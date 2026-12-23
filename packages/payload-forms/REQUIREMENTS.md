# Requisitos — @be-partner-labs/payload-forms

Verificado: 2026-12-23

- Sin peers en esta versión: funciones puras para el servidor y el navegador. El plugin que viene después pedirá `payload` `^3.94.0` y `@payloadcms/plugin-form-builder`.
- El sitio usa `@payloadcms/plugin-form-builder`. Hasta que llegue el plugin de este paquete, el `create` público de `form-submissions` lo cierra el sitio (`formSubmissionOverrides.access.create`) y envía por una ruta propia que usa estas funciones. `payload-audit` marca ese `create` abierto como crítico.
- `forms` también conviene cerrarlo a la API (`formOverrides.access.read`): guarda los correos de notificación. La página lee en el servidor lo que necesita.
- Turnstile (opcional): un widget en Cloudflare con su site key (pública) y su secret (variable de entorno del sitio, nunca en el repo).
- Origen del lead (opcional): un middleware del sitio que guarde los `utm_*` del query string en cookies.

## Qué preguntarle al cliente

- Qué formularios tiene el sitio y a dónde tiene que llegar cada envío (correo, CRM, planilla).
- Si quiere Turnstile, y quién administra la cuenta de Cloudflare.
- Qué campañas mide (UTM) y si hay otros parámetros que quiera ver en cada lead.
