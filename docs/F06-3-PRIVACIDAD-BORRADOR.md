# F06.3 — Privacidad y consentimiento (borrador interno, no publicar)

## Política de privacidad — propuesta v0.2

Alcance aprobado: servicio gratuito operado por persona física en Costa Rica bajo la marca Arquitectura de la Inversión. La identificación legal completa se incorporará al texto final desde una fuente privada, previa revisión y autorización. Contacto: info@tesinversion.com. No se solicitan tarjetas ni se habilitan pagos en esta etapa.

Arquitectura de la Inversión ofrece contenido educativo y herramientas de análisis financiero. Para crear una cuenta solicitamos tu correo electrónico. El nombre podrá ser opcional si se habilita el perfil.

Usamos el correo para verificar tu identidad, permitirte acceder a las herramientas, gestionar tu cuenta y enviarte comunicaciones necesarias para su funcionamiento. La suscripción al newsletter es independiente y opcional; crear una cuenta no equivale a suscribirte.

Los proveedores técnicos que intervienen actualmente son Supabase (autenticación y base de datos), Resend (correo), Netlify (alojamiento) y Cloudflare (protección contra abuso). Estos servicios pueden procesar datos técnicos y personales fuera de Costa Rica. No guardamos contraseñas de usuario para el acceso por código. Los datos de cálculo no se asociarán a una cuenta salvo que se implemente y comunique expresamente esa función.

Puedes solicitar acceso, rectificación, eliminación o revocación del consentimiento según corresponda, escribiendo a info@tesinversion.com. La eliminación puede estar sujeta a obligaciones legales aplicables.

## Pendientes legales — no publicar hasta resolver

- La modalidad de persona física está aprobada. Confirmar suficiencia del domicilio indicado, identificación que debe publicarse, contacto y procedimiento de derechos; no almacenar datos personales de la titular en este repositorio.
- Plazos concretos de conservación, incluyendo cuentas no verificadas, registros técnicos y evidencias de consentimiento.
- Revisar base jurídica, información previa, transferencias internacionales, proveedores y contratos, y aplicabilidad de inscripción de bases de datos ante PRODHAB conforme a Ley 8968 y reglamento.
- Inventariar analítica/cookies, contacto, newsletter Substack y flujos efectivos; no afirmar que no existen sin auditoría.
- Aprobar condiciones de uso separadas y política final; revisión jurídica local antes de publicación.

## Evolución comercial

Antes de habilitar productos de pago, revisar y actualizar la documentación, obligaciones fiscales, facturación, contratación, precios, cancelaciones y tratamiento de datos de clientes. La gratuidad actual no elimina las obligaciones de protección de datos.

## Diseño técnico

- Aviso de privacidad y condiciones accesibles antes de enviar el OTP; aceptación explícita según texto aprobado.
- Newsletter voluntario, inicialmente sin marcar; no transferir a Substack hasta tener mecanismo de suscripción autorizado.
- Eventos versionados account_privacy, terms_of_use, newsletter, granted, recorded_at del servidor y user_id. Registrar decisiones mediante servidor autenticado, no confiar en user_metadata para autorización. No activar marketing ni registrar aceptación de textos todavía no aprobados.
- Migración Supabase 20261211022655 account_consent_events_v1: RLS; usuario lee sus propios eventos, no escribe ni modifica; rol servidor inserta con timestamp por defecto. Falta endpoint autenticado y pruebas reales de aislamiento.
- Registro público y publicación permanecen pendientes.
