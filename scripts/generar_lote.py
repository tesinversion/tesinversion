#!/usr/bin/env python3
"""Regenera las páginas SEO desde data/terminos.json y data/paginas-seo.json.
Ejecutar: python3 scripts/generar_lote.py
Los archivos HTML, sitemap.xml y assets/paginas-seo.js son generados; no editarlos a mano.
"""
import html
import json
import re
import subprocess
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def esc(value):
    return html.escape(str(value), quote=True)


def paragraphs(text):
    return "\n".join(
        "<p>" + esc(p.strip()).replace("\n", "<br>") + "</p>"
        for p in (text or "").split("\n\n") if p.strip()
    )


def render(term, info, template):
    slug = info["slug"]
    url = "https://tesinversion.com/" + slug + "/"
    example = term.get("example", "")
    if term["id"] == "roic":
        # Evitar estadísticas generales sin atribución verificable en la guía.
        example = example.split("Como dato importante:")[0].strip()
    formula = term.get("formula") or ""
    formula_section = (
        '<section aria-labelledby="calculo">'
        '<h2 id="calculo">Fórmula de ' + esc(term["es"]) + '</h2>'
        '<div class="formula">' + esc(formula) + '</div></section>'
        if formula else ""
    )
    schema = {
        "@context": "https://schema.org",
        "@type": "DefinedTerm",
        "name": term["es"],
        "alternateName": term.get("en") or term["es"],
        "description": term["definition"],
        "url": url,
        "inDefinedTermSet": "https://tesinversion.com/diccionario/"
    }
    fields = {
        "__TITLE__": esc(info["title"]),
        "__META__": esc(info["intro"][:160]),
        "__URL__": esc(url),
        "__SLUG__": esc(slug.replace("-", "_")),
        "__SCHEMA__": json.dumps(schema, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
        "__CATEGORY__": esc(term["cat"].capitalize()),
        "__HEADING__": esc(info["heading"]),
        "__INTRO__": esc(info["intro"]),
        "__NAME__": esc(term["es"]),
        "__DEFINITION__": paragraphs(term["definition"]),
        "__FORMULA_SECTION__": formula_section,
        "__EXAMPLE__": paragraphs(example),
        "__INSIGHT__": esc(info["insight"]),
        "__ID__": esc(term["id"])
    }
    page = template
    for key, value in fields.items():
        page = page.replace(key, value)
    assert "__" not in page, "Marcador no resuelto"
    return page


def main(check=False):
    catalog = json.loads((ROOT / "data/terminos.json").read_text(encoding="utf-8"))
    config = json.loads((ROOT / "data/paginas-seo.json").read_text(encoding="utf-8"))
    template = (ROOT / "scripts/plantilla-seo.html").read_text(encoding="utf-8")
    snapshots = json.loads((ROOT / "data/guide-figure-snapshots.json").read_text(encoding="utf-8"))
    by_id = {term["id"]: term for term in catalog}
    assert len(by_id) == len(catalog) and len(catalog) > 0, "IDs duplicados o catálogo vacío"
    slugs = [entry["slug"] for entry in config]
    assert len(slugs) == len(set(slugs)), "Slugs duplicados"
    header = re.search(r'<header class="ai-site-header">.*?</header>', template, re.S).group()
    footer = re.search(r'<footer class="ai-site-footer">.*?</footer>', template, re.S).group()
    outputs = {}
    for entry in config:
        slug = entry["slug"]
        assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug), "Slug inválido"
        term = by_id[entry["id"]]
        special = ROOT / "scripts/guide-templates" / (slug + ".html")
        if special.exists():
            # Los gráficos existentes son editoriales y deben concordar con el ejemplo.
            example = (term.get("example") or "").strip()
            if term["id"] == "roic":
                example = example.split("Como dato importante:")[0].strip()
            assert snapshots[slug] == {"example": example, "formula": term.get("formula")}, "Revisar gráfico y fórmula de " + slug + " antes de regenerar"
            page = special.read_text(encoding="utf-8")
            schema = {"@context":"https://schema.org","@type":"DefinedTerm","name":term["es"],"alternateName":term.get("en") or term["es"],"description":term["definition"],"url":"https://tesinversion.com/"+slug+"/","inDefinedTermSet":"https://tesinversion.com/diccionario/"}
            fields = {"__HEADER__":header,"__FOOTER__":footer,"__DEFINITION__":paragraphs(term["definition"]),"__EXAMPLE__":paragraphs(example),"__FORMULA__":esc(term.get("formula") or ""),"__SCHEMA__":json.dumps(schema, ensure_ascii=False, separators=(",", ":")).replace("</","<\\/")}
            for key,value in fields.items():
                page = page.replace(key,value)
            assert not re.search(r"__[A-Z_]+__",page), "Marcador pendiente"
        else:
            page = render(term,entry,template)
        outputs[ROOT / slug / "index.html"] = page
    page_index = {entry["id"]: {"slug":entry["slug"]} for entry in config}
    outputs[ROOT / "assets/paginas-seo.js"] = "// Generado desde data/paginas-seo.json con scripts/generar_lote.py\nwindow.SEO_PAGES = " + json.dumps(page_index, ensure_ascii=False,separators=(",",":")) + ";\n"
    urls = ["https://tesinversion.com/", "https://tesinversion.com/diccionario/"] + ["https://tesinversion.com/"+slug+"/" for slug in slugs]
    outputs[ROOT / "sitemap.xml"] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join("  <url><loc>"+esc(url)+"</loc></url>\n" for url in urls) + "</urlset>\n"
    if check:
        changed = [str(p.relative_to(ROOT)) for p,content in outputs.items() if not p.exists() or p.read_text(encoding="utf-8") != content]
        assert not changed, "Regeneración cambiaría: " + ", ".join(changed)
    else:
        for dest,content in outputs.items():
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_text(content,encoding="utf-8")
    subprocess.run(["node", "scripts/sync-layout.cjs"] + (["--check"] if check else []),cwd=ROOT,check=True)
    print("SEO",len(config),"guías verificadas" if check else "guías generadas")

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    main(parser.parse_args().check)
