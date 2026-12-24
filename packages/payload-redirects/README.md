# @be-partner-labs/payload-redirects

Redirects editables desde `/admin` que funcionan en cualquier ruta.

- 301 o 302 por redirect (el plugin oficial de Payload siempre da 307).
- `from` se guarda normalizado: URL completa, slash final, query, mayúsculas y prefijo de idioma se limpian al guardar, así lo que ve el editor es exactamente lo que hace match.
- Tabla de lookup para el proxy: descarta redirects sin destino, los que apuntan a sí mismos y los que taparían una página publicada.

## Uso

```ts
// src/paths.ts — una sola instancia, compartida por el plugin y el proxy
import { createPathNormalizer } from '@be-partner-labs/payload-redirects'

export const paths = createPathNormalizer({ locales: ['en', 'es'], defaultLocale: 'en' })
```

```ts
// payload.config.ts
import { redirectsPlugin } from '@be-partner-labs/payload-redirects'
import { paths } from './paths'

plugins: [
  redirectsPlugin({
    collections: ['pages', 'posts'],
    normalizePath: paths.normalizePath,
    // opcional
    defaultType: '301',
    labels: { fromDescription: 'La ruta antigua, p. ej. /pagina-vieja.' },
    overrides: { admin: { group: 'Config' } },
  }),
]
```

```ts
// tabla de redirects (p. ej. para un route handler)
import { getRedirectEntries } from '@be-partner-labs/payload-redirects'

const entries = await getRedirectEntries(payload, {
  normalizePath: paths.normalizePath,
  livePages: { collection: 'pages', locales: ['en', 'es'] },
  // opcional: páginas anidadas u otras URLs
  resolvePath: (relationTo, doc) =>
    relationTo === 'pages' ? myPagePath(doc) : `/${relationTo}/${doc.slug}`,
})
```

Un redirect nunca tapa una página publicada de `livePages`. Si hay páginas en varias colecciones, pasa una lista, cada una con su ruta:

```ts
livePages: [
  { collection: 'pages' },
  { collection: 'products', pathOf: (doc) => `/products/${doc.slug}` },
]
```

Sin `pathOf`, la ruta es `/<slug>` en cualquier colección. Si `pathOf` usa algo más que `slug`, pide esos campos en `select`.

## Proxy (`/next`)

El proxy no puede importar Payload, así que lee la tabla de un route handler y la guarda en memoria.

```ts
// app/next/redirects/route.ts
import { getRedirectEntries } from '@be-partner-labs/payload-redirects'
import { createRedirectsRoute } from '@be-partner-labs/payload-redirects/next'

export const GET = createRedirectsRoute(async () =>
  getRedirectEntries(await getPayload({ config }), {
    normalizePath: paths.normalizePath,
    livePages: { collection: 'pages' },
  }),
)
```

```ts
// src/proxy.ts
import { createRedirectLookup, redirectResponse } from '@be-partner-labs/payload-redirects/next'

const redirects = createRedirectLookup({ normalizer: paths })

export default async function proxy(req: NextRequest) {
  const match = await redirects.findRedirect(req.nextUrl.pathname, req.nextUrl.origin)
  if (match) return redirectResponse(req, match) // conserva el query string (utm_*)
  // …resto del proxy
}
```

```ts
// payload.config.ts: invalidar la tabla al editar
import { revalidateRedirects } from '@be-partner-labs/payload-redirects/next'

redirectsPlugin({ …, overrides: { hooks: { afterChange: [revalidateRedirects()] } } })
```

La lectura de la colección es pública. Crear, editar y borrar es solo para quien puede entrar al admin (tener sesión no basta: en una tienda los compradores también la tienen), salvo que el sitio lo cambie en `overrides.access`.

En migraciones y scripts, pasar `context: { disableRevalidate: true }` al escribir redirects.

## Extender

| Qué                                  | Cómo                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------- |
| Textos del admin                     | `labels`                                                                |
| Grupo, access, hooks de la colección | `overrides`                                                             |
| URL de un documento referenciado     | `resolvePath`                                                           |
| Qué cuenta como página publicada     | `livePages` (una o varias): `collection`, `locales`, `pathOf`, `select` |
| Endpoint, TTL y timeout del lookup   | `createRedirectLookup({ endpoint, ttlMs, timeoutMs })`                  |
| Tag de caché                         | `createRedirectsRoute(fn, { tag })` y `revalidateRedirects(tag)`        |
| Reglas de filtrado propias           | `buildRedirectEntries` es pura: úsala con tus documentos                |
