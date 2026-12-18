# Fase 2 — regresión del diccionario (2026-12-10)
Base comparada: 9cfbcf14f2a28014ed6cc99d643ede8ea5c16d20 vs 504e928bab473a2d1e7858776cfa3df37bbec830.
CSS, JavaScript extraído, JSON, bundle de términos y JS auxiliar eran idénticos al original; HTML equivalente salvo navegación aprobada y referencias externas. 169 IDs únicos, 11 categorías, 62 fórmulas.
Incidencia preexistente: EV/EBITDA aparecía antes de EBITDA. Se eleva el peso de coincidencias exactas del español (1000) e inglés (900); el resto de puntuaciones no cambia. Validación directa sobre las 169 denominaciones españolas y consultas de referencia, sin cambios a datos o fórmulas.
Se añade scripts/test-dictionary.cjs y se ejecuta antes de instalar herramientas de navegador. Se fija Ubuntu 24.04 en el workflow de prueba porque Playwright 1.51.1 falló al instalar Chromium en Ubuntu 26.04. Verificar resultado del workflow; no declarar prueba de navegador exitosa sin evidencia.

Auditoría 48588089749: 186 pruebas unitarias superadas, instalación Chromium correcta, 76 vistas y 24 comprobaciones de calculadoras sin fallos funcionales; 8 vistas con contraste insuficiente (Inicio y fórmulas, cuatro anchos). Ajuste: oscurecer textos secundarios de Inicio, mantener opacidad plena de fórmulas secundarias conservando foco. Se amplía auditoría a Contacto y Mi cuenta. Repetir y revisar resultado.
