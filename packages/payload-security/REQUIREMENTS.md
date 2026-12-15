# Requisitos — @be-partner-labs/payload-security

Verificado: 2026-12-14

- `anonymousReadCap`: `payload` `^3.94.0` (peer opcional). Sin migraciones: solo agrega hooks.
- `createRateLimiter` / `getClientIp`: un proxy que escriba `x-forwarded-for` (Vercel lo hace) u otro header de IP.
- `createPathGate`: un proxy de Next (`proxy.ts`) donde llamarlo.
- El rate limit real va en el firewall de la plataforma (WAF de Vercel o Cloudflare): configurarlo aparte.

## Qué preguntarle al cliente

- Qué páginas deben quedar ocultas mientras las revisa, y quién necesita verlas (necesitará usuario en el admin).
- Si el sitio tiene una API pública que consumen terceros con `depth` o `limit` altos (ajustar `maxDepth`/`maxLimit`).
