# @be-partner-labs/payload-security

Seguridad para sitios Payload: tope de lecturas anónimas, rate limit para route handlers y rutas ocultas tras el login. Sin dependencias en runtime.

## Tope de lecturas anónimas

```ts
import { anonymousReadCap } from '@be-partner-labs/payload-security'

plugins: [anonymousReadCap()] // depth ≤ 2, limit ≤ 100
```

Las colecciones públicas se leen sin sesión a propósito, pero `/api/pages?limit=0&depth=10` es barato de pedir y caro de responder, y cualquiera puede repetirlo. El plugin recorta `depth` y `limit` (`limit=0` y `pagination=false` cuentan como «todo») solo cuando:

- la lectura llega por REST o GraphQL (la **Local API**, que es por donde lee el sitio, no se toca), y
- no hay sesión (el admin pide lo que necesita).

Es un hook `beforeOperation` y no `config.maxDepth`, porque eso también recortaría las lecturas del propio sitio.

| Opción                   | Default |
| ------------------------ | ------- |
| `maxDepth`               | `2`     |
| `maxLimit`               | `100`   |
| `collections`, `globals` | todas   |

Baja el costo del peor pedido, no la cantidad de pedidos: eso va en el firewall de la plataforma.

## Rate limit para route handlers

```ts
import { createRateLimiter, getClientIp } from '@be-partner-labs/payload-security'

const isRateLimited = createRateLimiter({ windowMs: 60_000, max: 5 })

export async function POST(req: Request) {
  if (isRateLimited(getClientIp(req))) {
    return Response.json({ error: 'Too many requests' }, { status: 429 })
  }
  // …
}
```

**Es un respaldo, no una defensa.** Cuenta en memoria: un deploy o un cold start lo reinicia, y cada instancia o región lleva su propia cuenta (el límite real es `max × instancias`). Cuando responde, la función ya corrió y se cobró. El límite de verdad va en el firewall (por ejemplo, el WAF de Vercel); esto sigue funcionando en preview, en local y si alguien borra una regla del firewall.

- Un limiter por ruta, con su propio número: un banner de cookies se llama varias veces por visita; un formulario, una.
- Los rechazos también cuentan: un cliente que insiste sigue bloqueado hasta que se detiene.
- `getClientIp` lee `x-forwarded-for` (primer valor). Usa `{ header }` para otro proxy (`cf-connecting-ip`). Solo es confiable detrás de un proxy que lo escribe.

## Rutas ocultas tras el login

```ts
// proxy.ts
import { createPathGate, parsePathList } from '@be-partner-labs/payload-security'

const gate = createPathGate({ paths: parsePathList(process.env.GATED_PATHS) })

export function proxy(req: NextRequest) {
  const names = req.cookies.getAll().map((c) => c.name)
  if (gate.isGated(req.nextUrl.pathname) && !gate.hasSession(names)) {
    return NextResponse.redirect(new URL('/', req.url))
  }
}
```

Para esconder páginas que el cliente todavía revisa, o que no deben indexarse. **Esconde, no protege**: revisa que exista la cookie de sesión (`payload-token`, o `cookieName`), no que sea válida, y una cookie se falsifica fácil. Para algo confidencial, verifica el token.

- El match es por segmento: `/es` oculta `/es/faq` pero no `/estadisticas`.
- La lista la pasa el sitio (el paquete no lee `process.env`). En el proxy conviene una variable de entorno y no un global de Payload: el proxy corre en cada request y leer la base ahí es un round trip por página.
