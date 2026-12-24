# Requisitos — @be-partner-labs/payload-forms

Verificado: 2026-12-24

- `payload` `^3.94.0 || ^4.0.0-beta.15` y `@payloadcms/plugin-form-builder` `^3.94.0 || ^4.0.0-beta.15` (peers opcionales), para `secureFormBuilder`, el endpoint y `getPublicForm`. Las funciones del core no los necesitan.
- Agregar el plugin necesita una migración: `requiresConsent` en `forms`, `valueType`, `placeholder` y `autocomplete` en los bloques, `consentGiven` y `consentAt` en `form-submissions`. Con `consent: false` no van `requiresConsent`, `consentGiven` ni `consentAt`; **en un sitio que ya los tenía, la migración borra esas columnas y, con ellas, la prueba de consentimiento guardada**: respaldarla antes.
- El navegador envía a `POST /api/form-submissions/submit` (ya no al REST de `form-submissions`, que queda cerrado) con `honeypot` y `renderedAt`, y `turnstileToken` si hay Turnstile.
- Si una página leía `forms` por la API desde el navegador, ahora lo lee en el servidor con `getPublicForm` (o el sitio deja su `read` abierto a propósito).
- Para adjuntos: `fields: { upload: true }` y `uploadCollections` en el form-builder, `attachments` en `secureFormBuilder`, y una colección de uploads **privada** (sin read anónimo y, si los clientes del sitio tienen cuenta, solo para admins: `adminOnly`) con su storage, por ejemplo `@payloadcms/storage-s3` a un bucket sin acceso público. El endpoint corre en Node (usa `Buffer`). Agregar la colección necesita una migración.
- Un limitador de peticiones para `rateLimit` (por ejemplo el de `payload-security`).
- Para `/react`: `react` `^19.0.0` (peer opcional) y componentes cliente (`'use client'`). Turnstile es opcional: sin site key, `useTurnstile` no carga nada. Si el sitio tiene una CSP, `https://challenges.cloudflare.com` va en `script-src` y `frame-src` cuando use Turnstile.
- Turnstile (opcional): un widget en Cloudflare con su site key (pública) y su secret (variable de entorno del sitio, nunca en el repo).
- Origen del lead (opcional): un middleware del sitio que guarde los `utm_*` del query string en cookies.

## Qué preguntarle al cliente

- Qué formularios tiene el sitio y a dónde tiene que llegar cada envío (correo, CRM, planilla).
- Si los formularios piden consentimiento y si hay que guardar la prueba; si no, `consent: false`.
- Si quiere Turnstile, y quién administra la cuenta de Cloudflare.
- Qué campañas mide (UTM) y si hay otros parámetros que quiera ver en cada lead.
