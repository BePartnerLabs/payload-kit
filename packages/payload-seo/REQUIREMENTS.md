# Requisitos — @be-partner-labs/payload-seo

Verificado: 2026-12-24

- `.` (JSON-LD): sin dependencias.
- `/plugin`: `payload` y `@payloadcms/plugin-seo` `^3.94.0 || ^4.0.0-beta.15` (peers opcionales: el sitio los instala). Agregar campos (`meta.*`, `ogTitle`, `ogDescription`) cambia el esquema: generar y correr la migración.
- `/next`: `next` `>=16.4.0 <17`; `metadataBase` en el layout, para que `path` resuelva a URL absoluta.
- Una imagen por defecto para compartir en raster de 1200×630, y la variante `og` en la colección de media si se quiere recortar.
- La URL pública del sitio, pasada como opción (el paquete no lee `process.env`).

## Qué preguntarle al cliente

- Nombre legal o comercial que debe aparecer en buscadores, y logo (raster o SVG simple).
- Perfiles oficiales en redes (para `sameAs`).
- Dirección y teléfono públicos, si los quiere mostrar (la dirección se emite solo si tiene calle y ciudad).
- Si ofrece servicios por zona: en qué países o regiones.
