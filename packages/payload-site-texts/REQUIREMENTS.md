# Requisitos — @be-partner-labs/payload-site-texts

Verificado: 2026-12-17

- `payload` `^3.94.0` y, para `/next`, `next` `>=16.4.0 <17` (peers).
- El global es nuevo: generar y correr la migración (una tabla con el campo `json`, localizada si la config tiene `localization`, y sus versiones).
- Los mensajes del sitio en archivos por idioma (JSON con mensajes ICU), importables desde el código del servidor.
- Un test con `checkTabs` para que una sección nueva no quede sin decidir.

## Qué preguntarle al cliente

- Qué textos quiere poder cambiar sin pedirlo (rótulos, botones, mensajes de formulario) y cuáles no (errores, textos legales, SEO).
- Quién puede editarlos: por defecto, cualquier usuario del admin.
