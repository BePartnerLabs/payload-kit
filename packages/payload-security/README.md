# @be-partner-labs/payload-security

Seguridad para sitios Payload: tope de lecturas anónimas, rate limit para route handlers, rutas ocultas tras el login y archivos de formularios públicos en un bucket privado.

| Entrada                                            | Necesita                                                         |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| `@be-partner-labs/payload-security`                | nada (`payload` solo para el plugin)                             |
| `@be-partner-labs/payload-security/public-uploads` | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `payload` |

## Tope de lecturas anónimas

```ts
import { anonymousReadCap } from '@be-partner-labs/payload-security'

plugins: [anonymousReadCap()] // depth ≤ 2, limit ≤ 100
```

Las colecciones públicas se leen sin sesión a propósito, pero `/api/pages?limit=0&depth=10` es barato de pedir y caro de responder, y cualquiera puede repetirlo. El plugin recorta `depth` y `limit` (`limit=0` y `pagination=false` cuentan como «todo») solo cuando:

- la lectura llega por REST o GraphQL (la **Local API**, que es por donde lee el sitio, no se toca, aunque reciba el `req` de un visitante), y
- no hay sesión (el admin pide lo que necesita).

El tope es del pedido, no de sus relaciones: un documento con 300 relacionados los trae completos hasta `maxDepth`. Un endpoint propio que pase a la Local API un `limit` escrito por el visitante tiene que acotarlo por su cuenta.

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
- `getClientIp` lee `x-forwarded-for` (primer valor). Recibe un `Request` o el `req` de Payload, sin cast. Usa `{ header }` para otro proxy (`cf-connecting-ip`). Solo es confiable detrás de un proxy que lo escribe.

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

## Archivos de formularios públicos (`/public-uploads`)

Lo que sube cualquier visitante (la foto de un reclamo, un adjunto de un formulario) va a **su propio bucket, sin acceso público**, nunca a la colección de media del CMS. Así un archivo de un desconocido no queda con URL pública ni junto a los assets del sitio.

```ts
// uploads.ts
import { S3Client } from '@aws-sdk/client-s3'
import { createPublicUploads } from '@be-partner-labs/payload-security/public-uploads'

export const uploads = createPublicUploads({
  client: new S3Client({ region: 'auto', endpoint, credentials }), // lo arma el sitio
  bucket: privateBucket, // sin acceso público
  // maxBytes: 8 MB · allowedTypes: JPEG, PNG, WEBP, HEIC · urlTtlSeconds: 900
})
```

```ts
// route handler del formulario
const file = formData.get('photo')
if (isFileLike(file)) {
  const result = await uploads.accept(file)
  if (!result.ok) return Response.json({ error: messages[result.code] }, { status: 400 })
  data.photoKey = result.key // la única referencia al archivo
}
```

- `accept` revisa el tamaño y el **tipo real por los bytes del archivo** (nunca la extensión ni `File.type`, que manda el cliente). Guarda con un nombre aleatorio y la extensión del tipo detectado. Los errores son códigos (`empty`, `too-large`, `type-not-allowed`): el texto lo pone el sitio.
- PDF se habilita con `allowedTypes: [...IMAGE_TYPES, 'application/pdf']`.
- `download(key)` devuelve los bytes, para integraciones que aceptan adjuntos.

Para verlos desde el admin, un endpoint que da una URL firmada de corta duración:

```ts
import { createSignedUrlEndpoint } from '@be-partner-labs/payload-security/public-uploads'

// en la colección
endpoints: [
  createSignedUrlEndpoint({
    collection: 'claims',
    keyField: 'photoKey',
    signedUrl: uploads.signedUrl,
  }),
]
// GET /api/claims/:id/file-url → { url }
```

Pide sesión y lee el documento con las reglas de acceso de la colección (`overrideAccess: false`): quien no puede leer el registro no obtiene su archivo. La URL sirve a quien la tenga hasta que expira: no la guardes ni la mandes por correo.
