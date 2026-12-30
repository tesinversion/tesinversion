# V1 — Procedimiento interno de privacidad (30/12/2026)
Estado: propuesta operativa aprobada para pruebas; no sustituye revisión jurídica local.

## Formulario
- Campos requeridos: nombre, correo y mensaje, únicamente para responder y dar seguimiento a la consulta.
- Consentimiento no premarcado, obligatorio para enviar. Versión `contacto-2026-12-30-v1`; el texto y versión se conservan junto al mensaje y referencia de solicitud en Zoho Mail. La fecha de aceptación se aproxima mediante la fecha de recepción/envío del correo; no implica autenticación de identidad.
- El servidor rechaza consentimiento omitido, falso o de versión distinta. El mismo identificador de reintento conserva el cuerpo de correo sin cambios para idempotencia.
- Netlify, Resend y Zoho intervienen en el transporte y conservación según sus servicios; no crear listas de marketing ni altas automáticas.
- No registrar en logs de aplicación mensajes, credenciales, IP adicional ni datos del formulario; no almacenar en una base de datos nueva.
- Si cambia la finalidad o el aviso, actualizar texto y versión en HTML y servidor simultáneamente, ajustar pruebas y conservar el histórico de versiones en GitHub.

## Procedimiento de solicitudes
1. Revisar info@tesinversion.com de forma regular. Identificar solicitudes de acceso, rectificación, actualización, supresión o retiro de consentimiento.
2. Registrar solo referencia, fecha de entrada, derecho solicitado, estado y fecha de respuesta en un registro privado; no guardar documentos de identidad en el repositorio.
3. Verificar titularidad de forma proporcionada, preferentemente mediante el correo asociado; no facilitar datos de terceros.
4. Buscar los datos pertinentes en Zoho y, si procede, en Substack o los registros accesibles de proveedores. Coordinar solicitudes al proveedor cuando corresponda.
5. Responder sin cobro, con información clara, dentro del plazo legal aplicable (confirmar con asesoría local). Si existe obligación de conservar, explicar el alcance y motivo.
6. Marcar la solicitud resuelta y conservar solo evidencia necesaria. Revisar periódicamente consultas cerradas, eliminar datos que ya no sean necesarios y documentar excepciones por obligaciones legales o reclamaciones.

## Pendientes previos a producción
- Validar identidad y domicilio legal del responsable respetando la presentación pública Mariana; no incluir datos personales de la autora sin autorización.
- Confirmar plazos de conservación, acceso y eliminación en Zoho, Resend, Netlify y Substack, así como el alcance de la Ley 8968/reglamento, registro PRODHAB y normativa internacional aplicable. No prometer cumplimiento jurídico definitivo.
- Aprobar textos definitivos y despliegue; probar formulario real tras publicación.
