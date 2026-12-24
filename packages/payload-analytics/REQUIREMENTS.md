# Requisitos — @be-partner-labs/payload-analytics

Verificado: 2026-12-24

- `payload` `^3.94.0 || ^4.0.0-beta.15` (peer) para el plugin y `getAnalyticsIds`. Agregarlo necesita una migración: un global nuevo, o dos columnas en el global donde se agregan los campos.
- `/browser` no tiene peers: corre en el navegador de cualquier sitio.
- `react` `^19.0.0` (peer opcional) para `/react` y `/consent`; `@be-partner-labs/payload-consent` `>=0.6.0` (peer opcional) para `/consent`.
- Un banner de consentimiento (por ejemplo `@be-partner-labs/payload-consent`) que decida cuándo cargar cada tag.

## Qué preguntarle al cliente

- El ID de medición de GA4 (`G-…`): Google Analytics → Administrar → Flujos de datos → su sitio web. Pedir acceso de Analista para revisar los eventos.
- El ID del pixel de Meta (solo números): Administrador de eventos de Meta. Pedir acceso de Publicidad.
- Qué acciones del sitio cuentan como lead o contacto (formularios, WhatsApp, teléfono).
- Si hay páginas con datos privados en la URL además de `token`, `email` y `accessToken`.
