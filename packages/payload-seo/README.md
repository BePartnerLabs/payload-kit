# @be-partner-labs/payload-seo

SEO para sitios Payload, en tres entradas independientes:

| Entrada                               | Qué trae                                                                   | Necesita                |
| ------------------------------------- | -------------------------------------------------------------------------- | ----------------------- |
| `@be-partner-labs/payload-seo`        | JSON-LD de schema.org, `jsonLdString`, `absoluteUrl`                       | nada                    |
| `@be-partner-labs/payload-seo/plugin` | `@payloadcms/plugin-seo` (el oficial) con defaults y campos para compartir | `payload`, `plugin-seo` |
| `@be-partner-labs/payload-seo/next`   | `generateMeta` y `mergeOpenGraph` para `generateMetadata` de Next          | `next`                  |

El plugin oficial pone los campos `meta` en el admin; `/next` los convierte en el `<head>`.

## Plugin (`/plugin`)

```ts
import { seoPlugin } from '@be-partner-labs/payload-seo/plugin'

plugins: [
  seoPlugin({
    collections: ['pages', 'posts'],
    uploadsCollection: 'media',
    siteUrl: serverUrl, // lo pasa el sitio; el paquete no lee process.env
    pathOf: (doc, collection) =>
      collection === 'pages' ? `/${doc.slug}` : `/${collection}/${doc.slug}`,
    shareFields: true, // meta.ogTitle y meta.ogDescription
  }),
]
```

- `generateTitle` por defecto: `title`, si no `name`, sin el nombre del sitio (lo agrega `generateMeta`).
- `generateURL`: `siteUrl` + `pathOf` (por defecto `/<slug>`).
- `shareFields`: `true` (labels en inglés) o labels propios por campo: `{ ogTitle: { label: { es: 'Título al compartir' } } }`.
- Cualquier otra opción del plugin oficial pasa tal cual (`fields`, `tabbedUI`, `generateDescription`, …).
- Si una colección arma su pestaña SEO a mano, usa `shareFields(labels)` directo en sus campos.

## Metadata de Next (`/next`)

```ts
import { createMetadata } from '@be-partner-labs/payload-seo/next'

export const { generateMeta, mergeOpenGraph } = createMetadata({
  siteName: 'Mi Sitio',
  serverUrl,
  defaultImage: { url: '/og-default.png', width: 1200, height: 630 }, // raster: las redes no dibujan SVG
  defaultDescription: 'Lo que hacemos, en una frase.',
})

// en una página
export const generateMetadata = async () =>
  generateMeta({ doc: page, path: '/es/nosotros', languages: { en: '/about', es: '/es/nosotros' } })
```

- **Título**: `meta.title` → `title` → `name` → nombre del sitio, con `separator` (`|`) y el sitio al final. Si el editor ya escribió «X | Mi Sitio», no se repite.
- **Compartir**: `meta.ogTitle`/`ogDescription` si están; si no, el título y la descripción de arriba.
- **Imagen**: `meta.image` (variante `imageSize`, por defecto `og`) → `fallbackImage` (p. ej. el hero del documento) → `defaultImage`.
- `path` da el canonical y el `og:url`; `languages`, el hreflang (pásalo solo si conoces la ruta de cada idioma). `article` marca `og:type: article` con sus fechas.

## JSON-LD (`.`)

```ts
import { createJsonLd, jsonLdString } from '@be-partner-labs/payload-seo'

export const jsonLd = createJsonLd({
  name: 'Mi Sitio',
  url: serverUrl, // lo pasa el sitio; el paquete no lee process.env
  logo: '/logo.png',
})

const article = jsonLd.article({
  path: '/blog/hola',
  headline: post.title,
  datePublished: post.publishedAt,
  dateModified: post.updatedAt,
  authors: post.authors?.map((a) => a.name),
})
```

```tsx
const tag = (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(article) }} />
)
```

Usa siempre `jsonLdString` (no `JSON.stringify`): escapa `<`, así un texto del CMS con `</script>` no puede cerrar la etiqueta.

## Generadores

| Generador        | schema.org                       | Notas                                                                      |
| ---------------- | -------------------------------- | -------------------------------------------------------------------------- |
| `organization`   | `Organization`                   | `address` solo con calle y ciudad; `sameAs` con las redes oficiales        |
| `website`        | `WebSite`                        | `searchPath` opcional agrega el `SearchAction`                             |
| `article`        | `Article` o el `schemaType` dado | `dateModified` cae a `datePublished`                                       |
| `collectionList` | `CollectionPage` + `ItemList`    | Cada item con el mismo `@type` que emite su ficha                          |
| `breadcrumb`     | `BreadcrumbList`                 | `item` absolutas                                                           |
| `faqPage`        | `FAQPage`                        | La respuesta va en texto plano: la conversión desde rich text es del sitio |
| `service`        | `Service`                        | `areaServed` opcional (nombre de país u objeto schema.org)                 |

Los campos opcionales vacíos se omiten. Las rutas se resuelven contra `url`; las URLs absolutas (por ejemplo, imágenes en un CDN) quedan igual.

## Extender

Cada generador devuelve un objeto plano: se le pueden agregar campos con spread (`{ ...jsonLd.organization(), foundingDate: '2020' }`). Para un tipo que no está, arma el objeto a mano y serialízalo con `jsonLdString`.
