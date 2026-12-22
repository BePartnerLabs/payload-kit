# @be-partner-labs/payload-analytics

Tags de medición, Google Analytics 4 y Meta Pixel, y los eventos web generales, para cualquier sitio. Lo de ecommerce (ítems, carro, compra y reembolso por servidor) no va aquí: lo arma quien lo necesite sobre `track`.

- **Solo los eventos que defines.** Snippets oficiales; el pixel con `autoConfig` apagado, así no manda cada clic ni la metadata de la página.
- **Nunca en URLs privadas.** Los dos tags mandan la URL completa y el referrer: si alguno trae `token`, `email` o `accessToken` (configurable), no se cargan.
- **Un solo despacho.** `track` manda cada parte a su tag y no hace nada con un tag que no está cargado (sin consentimiento, sin ID): nunca lanza.

| Entrada                              | Qué trae                                                                                                                          |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `@be-partner-labs/payload-analytics` | `analyticsPlugin`, `analyticsFields`, `getAnalyticsIds`, `cleanIds`. Los IDs en el admin, validados, y su lectura en el servidor. |
| `/browser`                           | Carga de los tags, `stopTags`, URLs privadas, `track` y los eventos. Sin Payload ni React: sirve también en un sitio Astro.       |
| `/react`                             | `SiteTags`: carga cada tag con su consentimiento y lo para si se revoca.                                                          |
| `/consent`                           | `ConsentSiteTags`: `SiteTags` con el consentimiento de `@be-partner-labs/payload-consent`.                                        |

```sh
pnpm add @be-partner-labs/payload-analytics
```

## Los IDs en el admin

```ts
// payload.config.ts
import { analyticsPlugin } from '@be-partner-labs/payload-analytics'

plugins: [
  // su propio global «Analytics» (slug `analytics`), cerrado a la API
  analyticsPlugin(),
  // o en un global que el sitio ya tiene, dentro de un grupo
  // analyticsPlugin({ global: 'site-settings', group: 'analytics' }),
]
```

Agrega `ga4MeasurementId` y `metaPixelId`: les quita los espacios de un pegado y rechaza lo que no es un ID, con un mensaje que explica el formato. Un campo vacío vale: ese tag no se carga. Agregar el plugin necesita una migración (un global nuevo o dos columnas).

| Opción        | Por defecto                      | Qué                                                                                    |
| ------------- | -------------------------------- | -------------------------------------------------------------------------------------- |
| `global`      | —                                | Slug de un global existente donde agregar los campos. Si no existe, falla al arrancar. |
| `slug`        | `analytics`                      | Slug del global propio (sin `global`).                                                 |
| `group`       | —                                | Nombre de un grupo que envuelve los dos campos.                                        |
| `labels`      | inglés y español                 | Etiquetas, descripciones y mensajes de error.                                          |
| `afterChange` | —                                | Hooks del global, por ejemplo para revalidar la caché.                                 |
| `access`      | el de Payload (usuario logueado) | Solo para el global propio.                                                            |

Para ponerlos donde quieras (una pestaña, otro grupo), usa `analyticsFields(labels)` en tu propio global.

En el servidor, `getAnalyticsIds(payload, { global, group })` lee el global saltándose el access (el global sigue cerrado a la API) y devuelve `{ ga4?, metaPixel? }` limpios. Nunca lanza: si no puede leer, deja un error en el log y el sitio funciona sin medición. El layout lo llama en cada página, así que conviene cachearlo:

```ts
// src/analytics.ts
import { getAnalyticsIds } from '@be-partner-labs/payload-analytics'
import config from '@payload-config'
import { revalidateTag, unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

export const getIds = unstable_cache(
  async () => getAnalyticsIds(await getPayload({ config })),
  ['analytics-ids'],
  {
    tags: ['analytics-ids'],
  },
)

// en payload.config.ts: analyticsPlugin({ afterChange: [() => revalidateTag('analytics-ids', { expire: 0 })] })
```

## En el layout (React)

Con `payload-consent`, dentro de su `ConsentProvider`:

```tsx
// app/(frontend)/layout.tsx (server component)
import { ConsentSiteTags } from '@be-partner-labs/payload-analytics/consent'
import { getIds } from '@/analytics' // getAnalyticsIds cacheado, ver arriba

export default async function Layout({ children }) {
  const ids = await getIds()
  return (
    <ConsentProvider consent={consent} initial={await getConsent(consent)}>
      {children}
      <ConsentSiteTags {...ids} />
    </ConsentProvider>
  )
}
```

GA4 se carga con la categoría `analytics` y el pixel con `marketing`. Si las categorías del sitio se llaman distinto: `categories={{ analytics: 'stats', marketing: 'ads' }}`.

Con otro banner, `SiteTags` (`/react`) recibe el consentimiento como booleanos: `<SiteTags ga4={…} metaPixel={…} analytics={…} marketing={…} />`.

Los dos hacen lo mismo:

- no cargan nada antes del consentimiento;
- nunca cargan en una URL privada (`privateParams` cambia la lista);
- si se revoca, paran el tag;
- si se vuelve a aceptar, lo prenden de nuevo sin cargarlo dos veces.

Las páginas privadas tienen que llegar con una carga completa, como un link de un email o la vuelta de un pago. Si un tag ya cargado navega del lado del cliente hacia una de ellas, igual manda esa URL.

## Uso en el navegador, sin React

```ts
import {
  cleanIds,
  isPrivateReferrer,
  isPrivateUrl,
  loadGoogleAnalytics,
  loadMetaPixel,
  stopTags,
} from '@be-partner-labs/payload-analytics/browser'

// IDs desde la configuración del sitio; lo que no es un ID cuenta como vacío
const ids = cleanIds({ ga4: settings.ga4MeasurementId, metaPixel: settings.metaPixelId })
const blocked =
  isPrivateUrl(new URLSearchParams(location.search)) || isPrivateReferrer(document.referrer)

// después de que la persona acepta cada categoría
if (!blocked && ids.ga4 && consent.analytics) loadGoogleAnalytics(ids.ga4)
if (!blocked && ids.metaPixel && consent.marketing) loadMetaPixel(ids.metaPixel)

// si después revoca
stopTags(ids, { analytics: !consent.analytics, marketing: !consent.marketing })
```

`stopTags` les dice a los tags cargados que dejen de mandar (`ga-disable-<id>` y `fbq('consent', 'revoke')`). Un script cargado no se descarga: la siguiente carga completa de página llega sin él. Las cookies que ya dejó el pixel (`_fbp`) las borra el sitio.

## Eventos

| Función                                           | Cuándo                                           | GA4                | Meta                   |
| ------------------------------------------------- | ------------------------------------------------ | ------------------ | ---------------------- |
| `signUp({ method? })`                             | Se completó un registro                          | `sign_up`          | `CompleteRegistration` |
| `login({ method? })`                              | Inició sesión                                    | `login`            | —                      |
| `search({ searchTerm })`                          | Buscó en el sitio                                | `search`           | `Search`               |
| `share({ method?, contentType?, itemId? })`       | Compartió algo                                   | `share`            | —                      |
| `selectContent({ contentType, contentId })`       | Eligió un contenido (pestaña, tarjeta, descarga) | `select_content`   | —                      |
| `generateLead({ leadSource, value?, currency? })` | Un formulario que trae un lead                   | `generate_lead`    | `Lead`                 |
| `contact({ channel })`                            | Clic a WhatsApp, teléfono o email                | `contact` (propio) | `Contact`              |

Los que llevan evento de Meta aceptan `{ eventId }` como segundo argumento, para deduplicar con el mismo evento mandado por la Conversions API. Cada uno tiene su versión pura (`signUpEvent`, `searchEvent`…) que solo arma el evento.

Los eventos automáticos y los de medición mejorada (`page_view`, scroll, clics salientes, descargas, búsqueda por URL) los manda gtag solo: no hay que llamarlos.

## `track`

```ts
import { track } from '@be-partner-labs/payload-analytics/browser'

track({
  ga4: { name: 'purchase', params: { transaction_id: 'A-1', value: 19990, currency: 'CLP' } },
  meta: { name: 'Purchase', params: { value: 19990, currency: 'CLP' }, eventId: 'A-1' },
})
```

Cada parte es opcional. En Meta, los eventos estándar van con `fbq('track')` y cualquier otro nombre con `fbq('trackCustom')`. El tipo es `Track` (`(event: AnalyticsEvent) => void`): un paquete que arma eventos propios (por ejemplo, de ecommerce) puede recibir esta función por inyección sin depender de este paquete.
