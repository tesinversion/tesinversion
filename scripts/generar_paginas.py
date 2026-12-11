#!/usr/bin/env python3
"""Genera catálogo y guías sin sustituir los diseños editoriales aprobados."""
import argparse
import json
from pathlib import Path
from generar_lote import main as generate_guides
ROOT=Path(__file__).resolve().parents[1]

def main(check=False):
    terms=json.loads((ROOT/"data/terminos.json").read_text(encoding="utf-8"))
    assert isinstance(terms,list) and terms and len({t["id"] for t in terms})==len(terms)
    assert next(t for t in terms if t["id"]=="roic")["formula"]=="ROIC = NOPAT / Capital invertido"
    content="// Generado desde data/terminos.json con scripts/generar_paginas.py.\n// Modificar solo el JSON y ejecutar el generador.\nwindow.DICTIONARY_TERMS = "+json.dumps(terms,ensure_ascii=False,separators=(",",":"))+";\n"
    dest=ROOT/"assets/terminos.js"
    if check:
        assert dest.read_text(encoding="utf-8")==content, "Catálogo desactualizado"
    generate_guides(check)
    if not check:
        dest.write_text(content,encoding="utf-8")
    print("CATALOGO",len(terms),"términos")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    main(parser.parse_args().check)
