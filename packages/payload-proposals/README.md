# @be-partner-labs/payload-proposals

Propuestas de diseño en producción: un rediseño que se revisa con un link mientras el público sigue viendo la página aprobada.

- **Solo con sesión del admin.** El link `?proposal=<id>` sin sesión lleva al login de Payload y vuelve. Con sesión deja una cookie y, desde ahí, esa persona ve la variante en todas las URLs donde la propuesta aplica, en todos los idiomas. `?proposal=off` la apaga.
- **La página publicada no cambia.** La decisión es una función pura (`decide`): sin parámetro, cookie y sesión siempre responde `none`. Un id que ya no existe (un link viejo) borra la cookie.
- **Una ruta interna por propuesta.** El proxy reescribe a `/<locale>/proposal-preview/<id>/<ruta>`, con `noindex` y `Cache-Control: private, no-store`. Pedida a mano, esa ruta responde 404.
- **Agregar una propuesta es una entrada en el registro y la página de la variante.** El proxy no se toca.
- **Un menú para prenderlas y apagarlas** (opcional): la lista sale del servidor solo con una sesión verificada, así que el público nunca ve qué propuestas hay.

| Entrada                              | Qué trae                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `@be-partner-labs/payload-proposals` | `defineProposals`, `proposalsMenu`. Sin React.                                                                     |
| `/next`                              | `createProposalsProxy`, `proposalMetadata`, `verifyProposalSession`, `requireProposalSession`, `getProposalsMenu`. |
| `/react`                             | `useProposalsMenu`: estado headless del menú, para armar uno propio.                                               |
| `/ui`                                | `ProposalsMenu`: menú neutro, estilos con `--proposals-*`.                                                         |

```sh
pnpm add @be-partner-labs/payload-proposals
```

## Uso

### 1. El registro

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

### 2. El proxy

```ts
// src/proxy.ts — después de lo que esconde rutas, antes de next-intl
import { createProposalsProxy } from '@be-partner-labs/payload-proposals/next'
import type { NextRequest } from 'next/server'
import { proposals } from './proposals'

const proposalsStep = createProposalsProxy(proposals)

export function proxy(req: NextRequest) {
  return proposalsStep(req) ?? intlMiddleware(req)
}
```

### 3. La página de la variante

Va en la ruta interna: `[locale]/<segment>/<id>/<ruta canónica>`.

```tsx
// app/(frontend)/[locale]/proposal-preview/product-b/products/[slug]/page.tsx
import { proposalMetadata, requireProposalSession } from '@be-partner-labs/payload-proposals/next'
import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

export async function generateMetadata(props) {
  // la metadata publicada (con su canonical a la página real) + noindex
  return proposalMetadata(await publishedMetadata(props))
}

export default async function ProductB(props) {
  await requireProposalSession(await getPayload({ config }), await headers())
  // misma carga de datos que la página publicada; solo cambia la vista
}
```

### 4. El menú (opcional)

`getProposalsMenu` verifica la sesión con Payload y lee la cookie (que es `httpOnly`, el navegador no la ve); sin sesión devuelve `null` y el menú no se dibuja. `ProposalsMenu` es un client component: recibe los datos y los textos por props.

```tsx
// app/(frontend)/[locale]/ProposalsMenuSlot.tsx — server component
import { getProposalsMenu } from '@be-partner-labs/payload-proposals/next'
import { ProposalsMenu } from '@be-partner-labs/payload-proposals/ui'
import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { proposals } from '@/proposals'

export async function ProposalsMenuSlot({ locale }: { locale: string }) {
  const data = await getProposalsMenu(proposals, await getPayload({ config }), await headers(), {
    locale,
    // la ruta canónica del ejemplo → la URL en ese idioma
    localizePath: (route, locale) => (locale === 'en' ? route : `/${locale}${route}`),
  })
  return (
    <ProposalsMenu
      data={data}
      labels={{ title: 'Propuestas', viewing: 'Viendo:', off: 'Volver a la publicada' }}
    />
  )
}
```

```tsx
// en el layout: dentro de <Suspense>, para que solo esta parte sea dinámica
;<Suspense fallback={null}>
  <ProposalsMenuSlot locale={locale} />
</Suspense>
```

Leer `headers()` hace dinámico lo que lo rodea. Con `cacheComponents` el `<Suspense>` deja el resto de la página estático; sin él, conviene ponerlo solo en páginas que ya son dinámicas o en la barra del admin si el sitio tiene una.

Para otro diseño: `useProposalsMenu(data)` (`/react`) da `items` (con `active`), `current`, `offHref`, `open`, `setOpen` y `toggle`. `ProposalsMenu` acepta `renderLink` (por ejemplo, para usar `next/link`) y `className`.

**Estilos** (`--proposals-*`, en `:root` o en `.proposals-menu`): `background`, `color`, `border-color`, `radius`, `shadow`, `active` (fondo de la propuesta activa y del hover), `z-index`, `font`.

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

**`getProposalsMenu(proposals, payload, headers, { locale, localizePath })`** (`/next`): los datos del menú, o `null` sin sesión. **`proposalsMenu(proposals, { cookie, locale, localizePath })`** (core) es lo mismo sin verificar nada, para quien ya verificó la sesión por su cuenta.

**`ProposalsMenu`** (`/ui`): `data`, `labels` (`title`, `off`, `viewing` opcional), `renderLink`, `className`.

## Límites

- El proxy solo ve que la cookie de sesión exista: esconde, no protege. La página de la variante **tiene** que llamar a `requireProposalSession`, que verifica la sesión con Payload.
- Cerrar una propuesta también es trabajo: si se aprueba, la variante pasa a ser la página publicada y la entrada se borra; si se rechaza, se borran la entrada y la página. Una propuesta que nadie cierra es código muerto con URL.
- Los links del menú abren el `example` de cada propuesta. Si las URLs cambian por idioma, pasa `localizePath`; sin él se abre la ruta canónica tal cual.
