# @be-partner-labs/payload-proposals

Propuestas de diseño en producción: un rediseño que se revisa con un link mientras el público sigue viendo la página aprobada.

- **Solo con sesión del admin.** El link `?proposal=<id>` sin sesión lleva al login de Payload y vuelve. Con sesión deja una cookie y, desde ahí, esa persona ve la variante en todas las URLs donde la propuesta aplica, en todos los idiomas. `?proposal=off` la apaga.
- **La página publicada no cambia.** La decisión es una función pura (`decide`): sin parámetro, cookie y sesión siempre responde `none`. Un id que ya no existe (un link viejo) borra la cookie.
- **Una ruta interna por propuesta.** El proxy reescribe a `/<locale>/proposal-preview/<id>/<ruta>`, con `noindex` y `Cache-Control: private, no-store`. Pedida a mano, esa ruta responde 404.
- **Agregar una propuesta es una entrada en el registro y la página de la variante.** El proxy no se toca.

## Uso

```ts
// src/proposals.ts
import { defineProposals } from '@be-partner-labs/payload-proposals'

export const proposals = defineProposals({
  proposals: [
    {
      id: 'product-b',
      name: { en: 'Product page · B', es: 'Ficha de producto · B' },
      matches: /^\/products\/[^/]+$/, // o una función, o una ruta exacta
      example: '/products/some-product',
    },
  ],
  // URL → idioma y ruta canónica (la misma en todos los idiomas)
  splitPath: (pathname) => {
    const es = pathname === '/es' || pathname.startsWith('/es/')
    const route = es ? pathname.slice(3) || '/' : pathname
    return {
      locale: es ? 'es' : 'en',
      route: es ? route.replace(/^\/productos/, '/products') : route,
    }
  },
})
```

```ts
// src/proxy.ts — después de lo que esconde rutas, antes de next-intl
import { createProposalsProxy } from '@be-partner-labs/payload-proposals/next'

const proposalsStep = createProposalsProxy(proposals)

export function proxy(req: NextRequest) {
  return proposalsStep(req) ?? intlMiddleware(req)
}
```

```tsx
// app/(frontend)/[locale]/proposal-preview/product-b/products/[slug]/page.tsx
import { proposalMetadata, requireProposalSession } from '@be-partner-labs/payload-proposals/next'
import { headers } from 'next/headers'

export async function generateMetadata(props) {
  // la metadata publicada (con su canonical a la página real) + noindex
  return proposalMetadata(await publishedMetadata(props))
}

export default async function ProductB(props) {
  await requireProposalSession(await getPayload({ config }), await headers())
  // misma carga de datos que la página publicada; solo cambia la vista
}
```

## Opciones

**`defineProposals`**:

| Opción       | Por defecto        | Qué                                                                          |
| ------------ | ------------------ | ---------------------------------------------------------------------------- |
| `proposals`  | —                  | `{ id, name, matches, example }`. Ids en minúsculas, dígitos y guiones.      |
| `param`      | `proposal`         | Parámetro del link.                                                          |
| `cookieName` | `proposal`         | Cookie que la mantiene (`httpOnly`, `SameSite=Lax`).                         |
| `maxAge`     | 30 días            | Duración de la cookie, en segundos.                                          |
| `off`        | `off`              | Valor que apaga.                                                             |
| `segment`    | `proposal-preview` | Segmento de la ruta interna. Sin `_` adelante: Next no enruta esas carpetas. |
| `splitPath`  | sin idiomas        | URL → `{ locale, route }`.                                                   |

**`createProposalsProxy(proposals, options)`** (`/next`): devuelve una respuesta o `null` para seguir con el resto del proxy. Opciones: `hasSession(req)` (por defecto, que exista la cookie `<cookiePrefix>-token`), `cookiePrefix` (`payload`), `loginPath` (`/admin/login`), `notFound(req, locale)` (por defecto un 404 vacío; el sitio puede reescribir a su página 404).

**`proposalMetadata(published)`**, **`verifyProposalSession(payload, headers)`** y **`requireProposalSession(payload, headers)`** (`/next`): para la página de la variante.

## Límites

- El proxy solo ve que la cookie de sesión exista: esconde, no protege. La página de la variante **tiene** que llamar a `requireProposalSession`, que verifica la sesión con Payload.
- Cerrar una propuesta también es trabajo: si se aprueba, la variante pasa a ser la página publicada y la entrada se borra; si se rechaza, se borran la entrada y la página. Una propuesta que nadie cierra es código muerto con URL.
- El menú para prenderlas desde la barra del admin llega en un próximo PR (`/ui`).
