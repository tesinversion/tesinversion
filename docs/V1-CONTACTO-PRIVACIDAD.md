# V1 — Procedimiento interno de privacidad (30/12/2026)
Estado: procedimiento operativo aprobado por la autora para pruebas (30/12/2026); no sustituye revisión jurídica local ni autoriza producción.

## Formulario
- Campos requeridos: nombre, correo y mensaje, únicamente para responder y dar seguimiento a la consulta.
- Consentimiento no premarcado, obligatorio para enviar. Versión `contacto-2026-12-30-v1`; el texto y versión se conservan junto al mensaje y referencia de solicitud en Zoho Mail. La fecha de aceptación se aproxima mediante la fecha de recepción/envío del correo; no implica autenticación de identidad.
- El servidor rechaza consentimiento omitido, falso o de versión distinta. El mismo identificador de reintento conserva el cuerpo de correo sin cambios para idempotencia.
- Netlify, Resend y Zoho intervienen en el transporte y conservación según sus servicios; no crear listas de marketing ni altas automáticas.
- No registrar en logs de aplicación mensajes, credenciales, IP adicional ni datos del formulario; no almacenar en una base de datos nueva.
- Si cambia la finalidad o la declaración de consentimiento del formulario, actualizar texto y versión en HTML y servidor simultáneamente, ajustar pruebas y conservar el histórico de versiones en GitHub. En esta revisión se precisan los plazos de conservación y de atención de derechos; no cambia el texto ni la finalidad del consentimiento del formulario.

## Procedimiento de solicitudes
1. Revisar info@tesinversion.com cada día hábil. Identificar solicitudes de acceso, rectificación, actualización, supresión o retiro de consentimiento.
2. Registrar solo referencia, fecha de entrada, derecho solicitado, estado y fecha de respuesta en un registro privado; no guardar documentos de identidad en el repositorio.
3. Verificar titularidad de forma proporcionada, preferentemente mediante el correo asociado; no facilitar datos de terceros.
4. Buscar los datos pertinentes en Zoho y, si procede, en Substack o los registros accesibles de proveedores. Coordinar solicitudes al proveedor cuando corresponda.
5. Responder sin cobro y con información clara. Cuando aplique la Ley 8968 de Costa Rica, resolver las solicitudes de acceso, rectificación, supresión y cesión en un plazo de cinco días hábiles desde su recepción (art. 7); registrar fecha límite y escalar de inmediato si falta información o se requiere apoyo de un proveedor. Si existe obligación de conservar, explicar el alcance y motivo.
6. Marcar la solicitud resuelta y conservar solo evidencia necesaria. Registrar fecha de cierre, revisar mensualmente las consultas cerradas y eliminar las comunicaciones y evidencias que ya no tengan una finalidad legítima. Plazo ordinario máximo: 12 meses desde el cierre; si los datos dejan de ser necesarios antes, eliminarlos antes. Documentar excepcionalmente el motivo y plazo adicional por obligaciones legales, solicitudes pendientes o reclamaciones. La eliminación de mensajes y sus copias se hará según las opciones del proveedor; no afirmar borrado de copias que no controlamos.

## Conservación por proveedor
- Resend: la documentación oficial indica 30 días de conservación de contenido y metadatos de emails enviados, eventos, registros y métricas en Free, Pro y Scale. El borrado anticipado individual no está disponible de forma ordinaria; para derechos legales coordinar con soporte. Fuentes: https://resend.com/docs/knowledge-base/account-quotas-and-limits y https://resend.com/security/gdpr.
- Zoho Mail: aplicar la revisión mensual al buzón y confirmar las reglas de papelera, recuperación y copia de seguridad del plan contratado antes de comprometer un plazo de borrado definitivo. Fuente: https://www.zoho.com/mail/help/data-deletion-policy.html.
- Netlify: la documentación indica conservación de logs de funciones de al menos 24 horas, hasta 7 días según el plan; no equivale a todos los registros del alojamiento. Fuente: https://docs.netlify.com/build/functions/logs/.
- Google Analytics: los ajustes estándar de retención de datos de usuario y eventos son de 2 o 14 meses; confirmar el ajuste real de la propiedad y distinguir informes agregados. Fuente: https://support.google.com/analytics/answer/7667196.
- Substack: confirmar acceso, eliminación, exportación y retención según el servicio y las obligaciones aplicables; https://substack.com/privacy.

## Pendientes previos a producción
- Validar identidad y domicilio legal del responsable respetando la presentación pública Mariana; no publicar domicilio residencial ni añadir datos personales de la autora sin autorización. Consultar alternativa de domicilio profesional o de notificaciones legalmente suficiente.
- Confirmar plazos de conservación, acceso y eliminación en Zoho, Resend, Netlify y Substack, así como el alcance de la Ley 8968/reglamento, registro PRODHAB y normativa internacional aplicable. No prometer cumplimiento jurídico definitivo.
- Aprobar textos definitivos y despliegue; probar formulario real tras publicación.
