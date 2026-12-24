# Requisitos — @be-partner-labs/payload-security

Verificado: 2026-12-24

- `anonymousReadCap`: `payload` `^3.94.0 || ^4.0.0-beta.15` (peer opcional). Sin migraciones: solo agrega hooks.
- `createRateLimiter` / `getClientIp`: un proxy que escriba `x-forwarded-for` (Vercel lo hace) u otro header de IP.
- `createPathGate`: un proxy de Next (`proxy.ts`) donde llamarlo.
- `/public-uploads`: `@aws-sdk/client-s3` y `@aws-sdk/s3-request-presigner` `^3` (peers opcionales), y un bucket S3/R2 **sin acceso público**, distinto del de media, con credenciales que solo puedan leer y escribir en él. Un campo de texto en la colección para guardar la key, con su migración.
- El rate limit real va en el firewall de la plataforma (WAF de Vercel o Cloudflare): configurarlo aparte.

## Qué preguntarle al cliente

- Qué páginas deben quedar ocultas mientras las revisa, y quién necesita verlas (necesitará usuario en el admin).
- Qué archivos piden sus formularios (¿solo fotos o también PDF?) y de qué tamaño.
- Si el sitio tiene una API pública que consumen terceros con `depth` o `limit` altos (ajustar `maxDepth`/`maxLimit`).
