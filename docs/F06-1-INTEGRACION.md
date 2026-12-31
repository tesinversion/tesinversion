# F06.1 — Inicio v0.2 y calculadora ROIC v0.4

Rama de prueba, NO fusionar a main todavía. Conserva las rutas originales, logo oficial y las guías existentes. La nueva ruta /calculadoras/roic/ usa el mismo JavaScript del prototipo v0.4. Home abre un diálogo con esa misma página y permite abrirla en pantalla completa. Enlaces desde guía y tarjeta de fórmula ROIC. 

## Antes de publicar
- Validar preview de Netlify y enlaces internos en desktop/móvil, sin visitas/altas simuladas en GA4.
- Los metadatos robots de Home y calculadora se mantienen noindex para este boceto: al preparar publicación, restaurar index,follow en Home y decidir canonical/indexación para calculadora; verificar sitemap. No modificar robots.txt de producción. Revisar encabezado X-Robots-Tag de preview.
- Revisar accesibilidad, logo, enlaces externos y preservación de rutas históricas.
- Registro/consentimiento real, formatos adicionales y datos automáticos pendientes; no se capturan emails ni se interpretan PDF/XLSX.
- F06.2: EBITDA/márgenes, posición financiera, beneficio neto y CAGR. FCF aplazado. No despliegue de producción sin aprobación.
