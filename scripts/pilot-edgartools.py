"""Isolated EdgarTools pilot: source rows only, never write scanner/Supabase.
All monetary comparisons use raw USD against the previously verified SEC reference
values (stored in millions). Standard concept labels are evidence, not proof.
"""
import argparse
import json
import math
import re
import time
from collections import Counter
from datetime import date
from pathlib import Path

COMPANIES = {"META": (1326801, False), "AAPL": (320193, True), "COST": (909832, True),
             "AMZN": (1018724, True), "WMT": (104169, True), "NKE": (320187, True),
             "GOOGL": (1652044, False), "MSFT": (789019, False),
             "KO": (21344, True), "CAT": (18230, True)}
# Deliberately accept only precise original XBRL concepts; broad standardized
# aliases (e.g. TradeReceivables, InterestIncome) are captured, not trusted.
FIELDS = {
    "pnl": {
        "revenue": ("RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"),
        "cost": ("CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold"),
        "ebit": ("OperatingIncomeLoss",),
        "netIncome": ("NetIncomeLoss", "IncomeLossAttributableToParent"),
        "tax": ("IncomeTaxExpenseBenefit",),
        "interestNet": ("InterestIncomeExpenseNonoperatingNet",),
        "interestIncome": ("InterestIncomeNonoperating", "InvestmentIncomeInterest", "InterestIncomeOperating"),
        "interestExpense": ("InterestExpense", "InterestExpenseNonoperating", "InterestExpenseNonOperating"),
    },
    "balance": {
        "inventory": ("InventoryNet",),
        "receivables": ("AccountsReceivableNetCurrent", "AccountsReceivableNet"),
        "payables": ("AccountsPayableCurrent",),
        "deferredRevenue": ("ContractWithCustomerLiabilityCurrent", "DeferredRevenueCurrent", "UnearnedRevenueCurrent"),
        "cash": ("CashAndCashEquivalentsAtCarryingValue",),
        "equity": ("StockholdersEquity",),
        "debtCP": ("LongTermDebtCurrent", "ShortTermBorrowings", "DebtCurrent"),
        "debtLP": ("LongTermDebtNoncurrent", "LongTermDebtAndFinanceLeaseObligationsNoncurrent"),
    },
    "cashflow": {
        "da": ("DepreciationDepletionAndAmortization", "DepreciationAndAmortization"),
        "capexTotal": ("PaymentsToAcquireProductiveAssets",),
        "capexPPE": ("PaymentsToAcquirePropertyPlantAndEquipment",),
        "capexIntangibles": ("PaymentsToAcquireIntangibleAssets",),
        "dividendsTotal": ("PaymentsOfDividends", "PaymentsOfDividendsCommonStock"),
        "repurchases": ("PaymentsForRepurchaseOfCommonStock",),
    }
}

def clean(x):
    import pandas as pd
    if x is None or pd.isna(x):
        return None
    if isinstance(x, (str, bool, int)):
        return x
    try:
        n = float(x)
        return n if math.isfinite(n) else None
    except (TypeError, ValueError):
        return str(x)

def original_tag(x):
    return re.sub(r"^us-gaap[:_]", "", x) if isinstance(x, str) and re.match(r"^us-gaap[:_]", x) else None

def is_usd(x):
    return str(x).strip().lower() in ("usd", "iso4217:usd", "iso4217_usd")

def extract_rows(frame, end):
    if frame is None or frame.empty:
        return [], []
    cols = [c for c in frame.columns if str(c).startswith(end)]
    if len(cols) != 1:
        return [], [str(c) for c in frame.columns]
    out = []
    col = cols[0]
    for _, r in frame.iterrows():
        val = clean(r[col])
        if isinstance(val, bool) or not isinstance(val, (int,float)):
            continue
        out.append({"concept":clean(r.get("concept")), "label":clean(r.get("label")),
                    "standard_concept":clean(r.get("standard_concept")), "raw_value":val,
                    "unit":clean(r.get("unit")), "dimension":clean(r.get("dimension")),
                    "parent_abstract_concept":clean(r.get("parent_abstract_concept")),
                    "parent_concept":clean(r.get("parent_concept")), "preferred_sign":clean(r.get("preferred_sign"))})
    return out, [str(c) for c in frame.columns]

def compare(rows, tags, benchmark):
    allowed = [r for r in rows if original_tag(r["concept"]) in tags and not r["dimension"] and is_usd(r["unit"])]
    unique = sorted(set(r["raw_value"] for r in allowed))
    expected = benchmark.get("value") if benchmark and benchmark.get("state") == "imported" else None
    if expected is None:
        state = "unbenchmarked" if unique else "unavailable"
    elif not unique:
        state = "not_found"
    elif len(unique) != 1:
        state = "ambiguous"
    else:
        state = "matched" if math.isclose(unique[0]/1e6, expected, rel_tol=0, abs_tol=0.000001) else "different"
    return {"status":state,"reference_musd":expected,"reference_tag":benchmark.get("tag") if benchmark else None,
            "candidates":allowed}

# Candidate discovery is deliberately read-only. Labels/standard concepts help
# locate alternate reporting names but never authorize importing a value.
DIAGNOSTICS = {
    "ebit": r"operating (income|profit|loss)|income from operations|profit from operations",
    "da": r"depreciation|amortization",
    "capexPPE": r"property.{0,30}(plant|equipment)|capital expenditure",
    "interestNet": r"interest",
    "receivables": r"receivables?",
    "payables": r"payables?",
    "deferredRevenue": r"deferred revenue|unearned revenue|contract liabilit",
}
def diagnostic_rows(rows, key):
    pattern = DIAGNOSTICS.get(key)
    if not pattern:
        return []
    result = []
    for row in rows:
        if row["dimension"] or not is_usd(row["unit"]):
            continue
        haystack = " ".join(str(row.get(k) or "") for k in ("label", "standard_concept", "concept"))
        # Split camel case and underscore labels to support original XBRL aliases.
        haystack = re.sub(r"([a-z])([A-Z])", r"\1 \2", haystack).replace("_", " ")
        if re.search(pattern, haystack, re.I):
            result.append(row)
    return result

def review_decision(comparison):
    # A value match is corroboration, not semantic proof or an import permit.
    # Retain any verified baseline; no new or unverified amount is emitted.
    state = comparison["status"]
    if state == "matched":
        return "corroborated_only"
    if comparison["reference_musd"] is not None:
        return "retain_verified_reference"
    return "manual_source_review"

def selftest():
    import pandas as pd
    f=pd.DataFrame([{"concept":"us-gaap_OperatingIncomeLoss","label":"Operating income","unit":"USD","dimension":None,"2025-12-31 (FY)":123000000},
                    {"concept":"us-gaap_OperatingIncomeLoss","unit":"USD","dimension":"Segment","2025-12-31 (FY)":999000000},
                    {"concept":"us-gaap_OperatingIncomeLoss","unit":"EUR","dimension":None,"2025-12-31 (FY)":900000000},
                    {"concept":"us-gaap_OperatingIncomeLoss","unit":"USD","dimension":None,"2025-12-31 (FY)":None}])
    rows,_=extract_rows(f,"2025-12-31")
    assert compare(rows,["OperatingIncomeLoss"],{"state":"imported","value":123})["status"]=="matched"
    assert compare(rows,["InterestExpense"],{"state":"imported","value":0})["status"]=="not_found"
    assert compare(rows,["OperatingIncomeLoss"],None)["status"]=="unbenchmarked"
    assert extract_rows(f,"2024-12-31")[0]==[]
    assert review_decision({"status":"different","reference_musd":0})=="retain_verified_reference"
    assert review_decision({"status":"unbenchmarked","reference_musd":None})=="manual_source_review"
    assert review_decision({"status":"matched","reference_musd":123})=="corroborated_only"
    assert len(diagnostic_rows(rows,"ebit"))==1
    assert not diagnostic_rows(rows,"interestNet")
    print("PILOT_UNIT_OK")

def run(tickers, max_filings, output):
    from edgar import Company, set_identity
    from importlib.metadata import version
    set_identity("Arquitectura de la Inversion SEC pilot info@tesinversion.com")
    print("EDGARTOOLS_VERSION", version("edgartools"), flush=True)
    ref = json.loads(Path("data/scanner-public-backups.json").read_text())["profiles"]
    captures = []
    for ticker in tickers:
        cik, physical = COMPANIES[ticker]
        base = ref.get(str(cik).zfill(10),{}).get("profile",{})
        references={r["end"]:r for r in base.get("years",[])}
        if base.get("wcOpening"):
            r=base["wcOpening"]; references[r["end"]]=r
        one={"ticker":ticker,"cik":cik,"physical":physical,"filings":[],"errors":[]}
        captures.append(one)
        try:
            filings=Company(cik).get_filings(form="10-K").head(min(max_filings,6 if physical else 5))
            for filing in filings:
                try:
                    end=str(filing.period_of_report)[:10]
                    date.fromisoformat(end)
                    acc=str(filing.accession_no)
                    if int(filing.cik)!=cik or filing.form!="10-K" or not re.fullmatch(r"\d{10}-\d{2}-\d{6}",acc):
                        raise ValueError("invalid issuer/filing")
                    item={"end":end,"accession":acc,"filing_date":str(filing.filing_date),
                          "source":"https://www.sec.gov/Archives/edgar/data/"+str(cik)+"/"+acc.replace("-","")+"/"+acc+"-index.html",
                          "statements":{},"comparisons":{}}
                    one["filings"].append(item)
                    x=filing.xbrl()
                    if x is None: raise ValueError("no XBRL")
                    for name,method in [("pnl","income_statement"),("balance","balance_sheet"),("cashflow","cashflow_statement")]:
                        # Docs expose cash_flow_statement; some release versions alias cashflow_statement.
                        if name=="cashflow":
                            method="cash_flow_statement" if hasattr(x.statements,"cash_flow_statement") else "cashflow_statement"
                        statement=getattr(x.statements,method)()
                        frame=statement.to_dataframe(view="standard", include_unit=True,include_standardization=True,presentation=False)
                        rows,cols=extract_rows(frame,end)
                        item["statements"][name]={"rows":rows,"columns":cols}
                        for key,tags in FIELDS[name].items():
                            baseline=references.get(end,{}).get("fields",{}).get(key)
                            # Amazon benchmark already removes noncommercial balances.
                            if ticker=="AMZN" and key in ("inventory","receivables","payables"):
                                baseline=references.get(end,{}).get("wcCommercial",{}).get("fields",{}).get(key)
                            result=compare(rows,tags,baseline)
                            result["decision"]=review_decision(result)
                            if key in DIAGNOSTICS:
                                result["diagnostic_rows"]=diagnostic_rows(rows,key)
                            item["comparisons"][key]=result
                    counts=Counter(v["status"] for v in item["comparisons"].values())
                    print("PILOT_PERIOD",ticker,end,"rows",sum(len(s["rows"]) for s in item["statements"].values()),dict(counts),flush=True)
                    for key in ("ebit","tax","da","capexPPE","interestNet","receivables","payables","deferredRevenue"):
                        c=item["comparisons"].get(key,{})
                        print("PILOT_FIELD",ticker,end,key,c.get("status"),c.get("reference_musd"),
                              [(a["raw_value"],a["concept"]) for a in c.get("candidates",[])],flush=True)
                    for key in DIAGNOSTICS:
                        c=item["comparisons"][key]
                        if c["status"]!="matched" or key=="da":
                            candidates=[{k:r.get(k) for k in ("concept","label","standard_concept","raw_value","parent_abstract_concept","parent_concept","preferred_sign")} for r in c.get("diagnostic_rows",[])]
                            print("PILOT_REVIEW",ticker,end,key,c["decision"],json.dumps(candidates,ensure_ascii=False),flush=True)
                    time.sleep(0.5)
                except Exception as e:
                    one["errors"].append(str(e)[:300]); print("PILOT_ERROR",ticker,str(e)[:300],flush=True)
        except Exception as e:
            one["errors"].append(str(e)[:300]); print("PILOT_ERROR",ticker,str(e)[:300],flush=True)
        output.write_text(json.dumps(captures,ensure_ascii=False,allow_nan=False,indent=2),encoding="utf8")
        print("PILOT_COMPANY",ticker,len(one["filings"]),len(one["errors"]),flush=True)
    if any(c["errors"] or not c["filings"] or any(not all(s["rows"] for s in f["statements"].values()) or len(f["statements"])!=3 for f in c["filings"]) for c in captures):
        raise SystemExit("Incomplete extraction; inspect pilot artifact. No production data modified.")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--tickers",nargs="+",choices=COMPANIES,default=list(COMPANIES))
    p.add_argument("--max-filings",type=int,choices=range(1,7),default=6)
    p.add_argument("--output",type=Path,default=Path("edgartools-pilot-results.json"))
    p.add_argument("--self-test",action="store_true")
    a=p.parse_args()
    if a.self_test:selftest()
    else:run(a.tickers,a.max_filings,a.output)
