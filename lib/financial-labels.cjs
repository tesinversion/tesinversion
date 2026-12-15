'use strict';
// Editorial recognition catalog: these labels and candidate tags are NOT an import allowlist.
// Partial or mixed concepts (debt, cash, trade balances, financial result) require reconciliation.
const LABELS=Object.freeze({
  "revenue": [
    [
      "Total net revenue",
      "Net revenues",
      "Sales",
      "Turnover",
      "Total sales",
      "Ingresos",
      "Ingresos totales",
      "Ventas",
      "Ventas netas",
      "Importe neto de la cifra de negocios",
      "Cifra de negocios"
    ],
    [
      "ifrs-full:Revenue"
    ]
  ],
  "ebit": [
    [
      "Operating result",
      "Operating earnings",
      "Profit loss from operating activities",
      "Resultado de explotación",
      "Resultado operativo",
      "Beneficio operativo",
      "Beneficio de explotación",
      "Utilidad operativa",
      "Ganancia operativa"
    ],
    [
      "ifrs-full:ProfitLossFromOperatingActivities"
    ]
  ],
  "da": [
    [
      "Depreciation and amortisation",
      "Depreciation depletion and amortization",
      "D&A",
      "Depreciación y amortización",
      "Amortización y depreciación",
      "Dotación a la amortización"
    ],
    [
      "us-gaap:DepreciationAndAmortization",
      "ifrs-full:DepreciationAndAmortisationExpense"
    ]
  ],
  "equity": [
    [
      "Total stockholders equity",
      "Equity attributable to owners of the parent",
      "Patrimonio neto atribuible a la dominante",
      "Patrimonio atribuible a los propietarios de la controladora",
      "Fondos propios",
      "Capital contable"
    ],
    [
      "ifrs-full:EquityAttributableToOwnersOfParent"
    ]
  ],
  "marketable": [
    [
      "Short-term investments",
      "Current investments",
      "Inversiones financieras temporales",
      "Inversiones financieras a corto plazo",
      "Valores negociables a corto plazo",
      "Activos financieros corrientes"
    ],
    [
      "us-gaap:ShortTermInvestments",
      "ifrs-full:CurrentFinancialAssets"
    ]
  ],
  "debtCP": [
    [
      "Short-term debt",
      "Current debt",
      "Current borrowings",
      "Short-term borrowings",
      "Current portion of long-term debt",
      "Commercial paper",
      "Deuda financiera corriente",
      "Deuda financiera a corto plazo",
      "Deudas con entidades de crédito a corto plazo",
      "Préstamos a corto plazo",
      "Vencimientos corrientes de deuda a largo plazo"
    ],
    [
      "us-gaap:DebtCurrent",
      "us-gaap:ShortTermBorrowings",
      "us-gaap:LongTermDebtCurrent",
      "us-gaap:CommercialPaper",
      "ifrs-full:CurrentBorrowings"
    ]
  ],
  "debtLP": [
    [
      "Long-term debt",
      "Non-current debt",
      "Noncurrent borrowings",
      "Long-term borrowings",
      "Deuda financiera no corriente",
      "Deuda financiera a largo plazo",
      "Deudas con entidades de crédito a largo plazo",
      "Préstamos a largo plazo",
      "Bonos a largo plazo"
    ],
    [
      "us-gaap:LongTermDebtNoncurrent",
      "ifrs-full:NoncurrentBorrowings"
    ]
  ],
  "positionDebtCP": [
    [
      "Short-term debt",
      "Current debt",
      "Current borrowings",
      "Short-term borrowings",
      "Current portion of long-term debt",
      "Commercial paper",
      "Current finance lease liabilities",
      "Deuda financiera corriente",
      "Deuda financiera a corto plazo",
      "Deudas con entidades de crédito a corto plazo",
      "Préstamos a corto plazo",
      "Arrendamientos financieros corrientes"
    ],
    [
      "us-gaap:DebtCurrent",
      "us-gaap:ShortTermBorrowings",
      "us-gaap:LongTermDebtCurrent",
      "us-gaap:CommercialPaper",
      "us-gaap:FinanceLeaseLiabilityCurrent",
      "ifrs-full:CurrentBorrowings"
    ]
  ],
  "positionDebtLP": [
    [
      "Long-term debt",
      "Non-current debt",
      "Noncurrent borrowings",
      "Long-term borrowings",
      "Noncurrent finance lease liabilities",
      "Deuda financiera no corriente",
      "Deuda financiera a largo plazo",
      "Deudas con entidades de crédito a largo plazo",
      "Préstamos a largo plazo",
      "Arrendamientos financieros no corrientes"
    ],
    [
      "us-gaap:LongTermDebtNoncurrent",
      "us-gaap:FinanceLeaseLiabilityNoncurrent",
      "ifrs-full:NoncurrentBorrowings"
    ]
  ],
  "taxRate": [
    [
      "Effective tax rate",
      "Effective income tax rate",
      "Tasa impositiva efectiva",
      "Tipo impositivo efectivo",
      "Tasa efectiva de impuestos"
    ],
    [
      "us-gaap:EffectiveIncomeTaxRateContinuingOperations"
    ]
  ],
  "netIncome": [
    [
      "Net profit attributable to owners of the parent",
      "Profit attributable to owners of parent",
      "Beneficio neto atribuible a la dominante",
      "Resultado atribuido a la sociedad dominante",
      "Resultado atribuible a los propietarios de la controladora"
    ],
    [
      "ifrs-full:ProfitLossAttributableToOwnersOfParent"
    ]
  ],
  "consolidatedNet": [
    [
      "Net income",
      "Net profit",
      "Profit for the year",
      "Profit loss for the period",
      "Consolidated net income",
      "Net income including noncontrolling interests",
      "Beneficio neto consolidado",
      "Resultado neto consolidado",
      "Resultado neto del ejercicio",
      "Resultado del ejercicio",
      "Utilidad neta consolidada",
      "Ganancia neta consolidada"
    ],
    [
      "us-gaap:NetIncomeLoss",
      "ifrs-full:ProfitLoss"
    ]
  ],
  "grossProfit": [
    [
      "Gross income",
      "Gross margin amount",
      "Beneficio bruto",
      "Resultado bruto",
      "Margen bruto",
      "Utilidad bruta"
    ],
    [
      "ifrs-full:GrossProfit"
    ]
  ],
  "cost": [
    [
      "Cost of goods sold",
      "Cost of sales",
      "Cost of revenue",
      "Costo de ventas",
      "Coste de ventas",
      "Costo de los ingresos",
      "Aprovisionamientos"
    ],
    [
      "ifrs-full:CostOfSales"
    ]
  ],
  "cashFlow": [
    [
      "Cash generated from operating activities",
      "Net cash from operating activities",
      "Flujos de efectivo de las actividades de explotación",
      "Flujos de efectivo de actividades operativas",
      "Flujo de caja operativo",
      "Caja generada por las operaciones"
    ],
    [
      "ifrs-full:CashFlowsFromUsedInOperatingActivities"
    ]
  ],
  "cash": [
    [
      "Cash and cash equivalents",
      "Cash equivalents",
      "Efectivo y equivalentes",
      "Efectivo y otros activos líquidos equivalentes",
      "Efectivo y equivalentes al efectivo",
      "Caja y bancos"
    ],
    [
      "ifrs-full:CashAndCashEquivalents"
    ]
  ],
  "capexPPE": [
    [
      "Additions to property plant and equipment",
      "Purchases of property and equipment",
      "Adquisiciones de inmovilizado material",
      "Compras de propiedad planta y equipo",
      "Inversiones en inmovilizado material"
    ],
    [
      "ifrs-full:PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"
    ]
  ],
  "capexIntangibles": [
    [
      "Acquisition of intangible assets",
      "Adquisiciones de inmovilizado intangible",
      "Compras de activos intangibles"
    ],
    []
  ],
  "dividends": [
    [
      "Dividends paid",
      "Dividendos pagados",
      "Pago de dividendos"
    ],
    []
  ],
  "repurchases": [
    [
      "Share repurchases",
      "Stock buybacks",
      "Recompra de acciones",
      "Adquisición de acciones propias"
    ],
    []
  ],
  "pretax": [
    [
      "Income before tax",
      "Profit before tax",
      "Resultado antes de impuestos",
      "Beneficio antes de impuestos",
      "Utilidad antes de impuestos"
    ],
    [
      "ifrs-full:ProfitLossBeforeTax"
    ]
  ],
  "tax": [
    [
      "Income taxes",
      "Tax expense",
      "Impuesto sobre beneficios",
      "Impuesto sobre las ganancias",
      "Gasto por impuesto a las ganancias"
    ],
    [
      "ifrs-full:IncomeTaxExpenseContinuingOperations"
    ]
  ],
  "nonoperating": [
    [
      "Nonoperating income expense net",
      "Other income expense net",
      "Interest and other income net",
      "Resultado no operativo neto",
      "Otros ingresos y gastos netos",
      "Resultado financiero"
    ],
    []
  ],
  "discontinued": [
    [
      "Income from discontinued operations net of tax",
      "Profit loss from discontinued operations",
      "Resultado de operaciones discontinuadas",
      "Resultado de actividades interrumpidas",
      "Resultado de operaciones interrumpidas"
    ],
    [
      "ifrs-full:ProfitLossFromDiscontinuedOperations"
    ]
  ],
  "inventory": [
    [
      "Inventory",
      "Inventories",
      "Inventories net",
      "Existencias",
      "Inventarios",
      "Inventarios netos"
    ],
    [
      "ifrs-full:Inventories"
    ]
  ],
  "receivables": [
    [
      "Trade receivables",
      "Accounts receivable",
      "Trade accounts receivable",
      "Clientes",
      "Deudores comerciales",
      "Cuentas por cobrar comerciales",
      "Deudores"
    ],
    [
      "ifrs-full:TradeAndOtherCurrentReceivables"
    ]
  ],
  "payables": [
    [
      "Trade payables",
      "Accounts payable",
      "Proveedores",
      "Acreedores comerciales",
      "Cuentas por pagar comerciales",
      "Acreedores"
    ],
    [
      "ifrs-full:TradeAndOtherCurrentPayables"
    ]
  ]
});
const normalizeLabel=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function enrichConcept(key,spec){const entry=LABELS[key]||[[],[]];return Object.freeze({...spec,labels:Object.freeze([...new Set([...(spec.labels||[]),...entry[0]])]),reviewTags:Object.freeze(entry[1])});}
function recognizeLabel(label){const n=normalizeLabel(label);if(!n)return [];return Object.entries(LABELS).filter(([,entry])=>entry[0].some(s=>normalizeLabel(s)===n)).map(([key])=>key);}
module.exports={LABELS,normalizeLabel,enrichConcept,recognizeLabel};
