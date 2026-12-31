# Requisitos — @be-partner-labs/payload-seasons

Verificado: 2026-12-31

- `payload` `^3.94.0 || ^4.0.0-beta.15` (peer). La lista es un campo de un global del sitio: agregarla necesita una migración.
- `react` `^19.0.0` (peer) para `/react`.
- Un layout propio donde poner `SeasonScript` en el `<head>` y `suppressHydrationWarning` en `<html>`.
- Si las páginas están en caché, revalidarlas cuando se guarda el global.
- El diseño de cada temporada: CSS del sitio con `[data-season='<clave>']`.

## Qué preguntarle al cliente

- Qué temporadas quiere, con primer y último día de cada una, y quién actualiza el calendario cada año.
- Qué cambia en cada una: colores, imágenes, barra de anuncios, productos destacados.
- Si alguna campaña es sorpresa: las futuras se ven en el código de la página, así que esa se activa el mismo día.
