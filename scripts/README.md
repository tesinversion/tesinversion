# Generación de páginas
Fuente editorial: data/terminos.json y data/paginas-seo.json. Ejecutar desde la raíz con Python 3 y Node:
- python3 scripts/generar_paginas.py --check: comprueba sin escribir.
- python3 scripts/generar_paginas.py: regenera catálogo, guías, sitemap y matriz.
- node scripts/sync-layout.cjs: sincroniza encabezado y pie.
Los cinco diseños de guías aprobados están en scripts/guide-templates/; la plantilla genérica sirve para nuevas guías. Los gráficos y enlaces aprobados se conservan. Si cambia una fórmula o ejemplo de una guía con gráfico, revisar ambos y actualizar data/guide-figure-snapshots.json de forma explícita. No actualizar el snapshot sin revisar el gráfico. Los metadatos editoriales específicos de las cinco guías se editan en sus plantillas. No publicar sin aprobación. La generación del sitemap mantiene su alcance previo; se revisará en fase SEO.
