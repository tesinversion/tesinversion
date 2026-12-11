# R01 · Radiografía empresarial — propuesta v0.1 (pendiente de aprobación)

## Objetivo
Ayudar a entender cómo funciona un negocio y qué revelan sus cifras, como complemento al diccionario, calculadoras y framework de tesis. No sustituye la investigación ni es una recomendación de inversión.

## Primera versión propuesta
Una ficha editorial visual, de una sola empresa, revisada manualmente, sin registro obligatorio ni integración de pagos. Seleccionar una empresa con informes primarios y segmentos comprensibles; preferir una ya investigada para aprovechar el trabajo existente. No abrir un desarrollo intensivo de datos hasta validar la utilidad del formato.

| Bloque | Contenido | Representación |
|---|---|---|
| Negocio | Actividad, segmentos y distribución de ventas | Barras proporcionales por segmento; respetar eliminaciones y reconciliación |
| Resultados | Ingresos, costos, gastos y beneficio operativo | Flujo financiero con conciliación; pérdidas y partidas atípicas explícitas |
| Crecimiento | Ventas, beneficio operativo y FCF, 5 ejercicios si disponibles | Series históricas, misma moneda y unidades |
| Rentabilidad | ROIC y márgenes operativos; metodología y denominadores explícitos | Series históricas; ROIC no calculable si no procede |
| Posición financiera | Efectivo, deuda financiera y vencimientos si disponibles | Comparación de importes, sin confundir deuda financiera con pasivos totales |
| Lectura del negocio | Ventajas, reinversión, riesgos y preguntas pendientes | Síntesis editorial breve y enlaces a fuentes/tesis |

Valoración: opcional en versión posterior; separar hechos, estimaciones y supuestos. No mostrar puntuaciones compuestas, precio objetivo automático ni recomendación. 

## Fuentes y trazabilidad
Usar informes anuales, 10-K/20-F, resultados y relaciones con inversores. Mostrar periodo fiscal, fecha de actualización, moneda, unidades, fuente por gráfico y metodología de métricas derivadas. Identificar ajustes, datos faltantes, cambios de segmentos y reexpresiones. No copiar gráficos propietarios ni usar fuentes comerciales sin revisar derechos. Reutilizar selectivamente el piloto SEC ya existente solo después de validar conciliaciones y cobertura. Sin contratar APIs ni prometer cobertura o actualización automática.

## Diseño
Azul de marca #1B2B6B, fondo claro, acento de radiografía #447D9B; azul para ingresos, ámbar para costos, menta para retornos y violeta para valoración. Paleta consistente, gráficos accesibles mediante cifras/etiquetas además de color, lectura móvil, sin copiar sistemas de puntuación de terceros. No cambiar textos existentes de la web.

## Criterios de validación
- Probar una ficha editorial con datos reales y fuentes verificadas antes de decidir automatización.
- Comprobar reconciliación aritmética, legibilidad móvil, comprensión y utilidad con lectores.
- Medir tiempo de preparación/actualización por ficha y coste incremental antes de elegir modelo operativo.
- Mantener R01 en investigación; producto, alcance final, precios y despliegue sujetos a aprobación. Sin cambios en producción.

## Identidad visual adaptable por empresa · 11/12/2026
Criterio aprobado por la autora: tema cromático restringido a la radiografía individual, con encabezado, pie, tipografía, navegación y estructura comunes. En prototipo Ferrari usa rojo sobrio y se dejan tokens de referencia NVIDIA verde y azul de respaldo; no existe aún ficha NVIDIA ni selector automático de empresas. Las categorías financieras con significado propio mantienen colores independientes; etiquetas y cifras nunca dependen solo del color. Asignar tema por identidad del emisor validada y usar azul por defecto; no descargar logos ni deducir colores en tiempo real. Validar contraste y responsive antes de producción. Sin API, costes o cambios de datos.

## Escáner · continuidad 11/12/2026
Nombre aprobado: Escáner; página de entrada con descripción de radiografía y buscador sin lista inicial; Inicio y navegación común. Pilares de crecimiento, ROIC, conversión FCF y salud financiera, promedio aritmético 25% cada uno, no calcular promedio si falta algún pilar; umbrales provisionales. Ferrari diseño aprobado como muestra histórica. 11/12: autora informa problema de apertura Microsoft, aprueba funcionamiento/diseño general y deja fórmula propia de FCF pendiente. Mantener cifras publicadas por Ferrari como muestra reportada, no automatizar cálculo FCF ni conversión para nuevas empresas. Vista de prueba: búsquedas AAPL/MSFT/META con datos parciales del snapshot FY2025, embebidos como subconjunto verificable del snapshot original para evitar fallo de carga del JSON; apertura en vista independiente y URL ?ticker=, retorno y navegación. No es búsqueda SEC en directo ni cobertura universal. Pendiente verificación navegador, ampliación extractor y plantilla universal, autenticación/limites, legal/cookies. No producción.
