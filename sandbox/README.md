# sandbox

App Next + Payload local para probar los paquetes de payload-kit antes de publicarlos. No se publica.

- SQLite en `sandbox/sandbox.db` (sin Postgres ni servicios externos).
- Los paquetes entran por `workspace:*`: se prueba el código del repo, compilado con `pnpm build`.
- Cada paquete se registra en `src/payload.config.ts` y suma sus tests de integración en `tests/`.

## Usar

```sh
cp sandbox/.env.example sandbox/.env   # y completar PAYLOAD_SECRET
pnpm build                             # compila los paquetes
pnpm sandbox:dev                       # http://localhost:3000/admin
```

El primer ingreso a `/admin` pide crear un usuario.

Tests (Payload real con SQLite en memoria, sin Next): `pnpm --filter ./sandbox test`.

Al agregar o quitar componentes de admin de un paquete: `pnpm --filter ./sandbox generate:importmap`.
