# @be-partner-labs/payload-analytics

Tags de medición, Google Analytics 4 y Meta Pixel, y los eventos web generales, para cualquier sitio. Lo de ecommerce (ítems, carro, compra y reembolso por servidor) no va aquí: lo arma quien lo necesite sobre `track`.

- **Solo los eventos que defines.** Snippets oficiales; el pixel con `autoConfig` apagado, así no manda cada clic ni la metadata de la página.
- **Nunca en URLs privadas.** Los dos tags mandan la URL completa y el referrer: si alguno trae `token`, `email` o `accessToken` (configurable), no se cargan.
- **Un solo despacho.** `track` manda cada parte a su tag y no hace nada con un tag que no está cargado (sin consentimiento, sin ID): nunca lanza.

| Entrada    | Qué trae                                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| `/browser` | Carga de los tags, `stopTags`, URLs privadas, `track` y los eventos. Sin Payload ni React: sirve también en un sitio Astro. |

El plugin de Payload (los IDs en un global, validados) y el componente de React condicionado a `payload-consent` llegan en los próximos PRs.

```sh
pnpm add @be-partner-labs/payload-analytics
```

## Uso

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
