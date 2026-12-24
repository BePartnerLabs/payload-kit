# Requisitos — @be-partner-labs/payload-proposals

Verificado: 2026-12-24

- `payload` `^3.94.0 || ^4.0.0-beta.15` y `next` `>=16.4.0 <17` (peers). Sin migraciones: no agrega colecciones.
- `react` `^19.0.0` (peer), solo si se usan `/react` o `/ui`.
- Un `proxy.ts` (o middleware) donde va el paso de propuestas, antes del de i18n.
- Usuarios en el admin para quien revisa (diseño interno y, cuando toca, el cliente).

## Qué preguntarle al cliente

- Quién del cliente revisa las propuestas y si ya tiene usuario en el admin.
- Qué página o sección se rediseña y la URL de ejemplo para el link.
