# Requisitos — @be-partner-labs/payload-site-texts

Verificado: 2026-12-24

- `payload` y `@payloadcms/ui` `^3.94.0 || ^4.0.0-beta.15`, `react` `^19` y, para `/next`, `next` `>=16.4.0 <17` (peers; un sitio con el admin de Payload ya los tiene).
- Regenerar el import map del admin (`payload generate:importmap`) para el editor de `/ui`.
- El global es nuevo: generar y correr la migración (una tabla con el campo `json`, localizada si la config tiene `localization`, y sus versiones).
- Los mensajes del sitio en archivos por idioma (JSON con mensajes ICU), importables desde el código del servidor.
- Un test con `checkTabs` para que una sección nueva no quede sin decidir.

## Qué preguntarle al cliente

- Qué textos quiere poder cambiar sin pedirlo (rótulos, botones, mensajes de formulario) y cuáles no (errores, textos legales, SEO).
- Quién puede editarlos: por defecto, cualquiera que pueda entrar al admin.
