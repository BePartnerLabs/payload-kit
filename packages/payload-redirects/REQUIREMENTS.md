# Requisitos — @be-partner-labs/payload-redirects

Verificado: 2026-12-24

- Payload `^3.94.0 || ^4.0.0-beta.15` y `@payloadcms/plugin-redirects` `^3.94.0 || ^4.0.0-beta.15` (peer dependencies: el sitio los instala).
- La colección `redirects` es nueva en un sitio que no la tenía: generar y correr la migración.
- En un sitio que ya tenía redirects con `from` sin normalizar, normalizarlos con una migración de datos antes de activar el lookup (si no, esos registros no hacen match).
- Si las páginas tienen slug localizado, pasar `locales` en `livePages`.
- Si hay páginas públicas en más de una colección (productos, posts), pasar todas en `livePages`, cada una con su `pathOf`.
- Para `/next`: Next `>=16.4.0 <17` (peer), un route handler para la tabla y el lookup en `proxy.ts` (ver README).

## Qué preguntarle al cliente

- Lista de URLs antiguas que deben seguir funcionando (export del sitio anterior o de Search Console).
- Si alguna redirección es temporal (302); por defecto todas son 301.
