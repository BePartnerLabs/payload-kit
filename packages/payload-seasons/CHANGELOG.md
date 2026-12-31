# @be-partner-labs/payload-seasons

## 0.17.0

### Minor Changes

- da47a83: Paquete nuevo: temporadas del año para un sitio. La lista (clave, desde, hasta, activa, texto y enlace) se edita en un global del sitio con `seasonsField`; `SeasonScript` pone `data-season` en `<html>` antes de pintar, según el día en la zona horaria del sitio, también con páginas en caché; `useSeason` y `getSeason` dan la temporada actual. Sin CSS.
