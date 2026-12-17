# @be-partner-labs/payload-consent

Consentimiento de cookies para un sitio con Payload: la decisión del visitante en una cookie, un log de prueba en Payload sin datos personales y la lectura en el servidor para cargar analytics solo con consentimiento.

- **Categorías configurables** (`analytics`, `marketing`…). Las cookies estrictamente necesarias no piden consentimiento y no se listan.
- **Versión de política**: si cambia `policyVersion`, las decisiones anteriores dejan de valer y el banner vuelve a preguntar.
- **Log sin datos personales**: una fila por decisión con un id aleatorio, que es el mismo que queda en la cookie del visitante, las opciones y la versión. No guarda IP ni huella.
- **Cerrado a la API**: las filas solo se crean por el endpoint `POST /api/consent-logs/record`, que acota los valores y responde solo el `id`. Nadie las edita; leerlas y borrarlas requiere sesión.

El sitio decide qué hace con el consentimiento (cargar GA, un pixel, Consent Mode): el paquete le da el estado.

## Uso

```ts
// src/consent.ts — una definición para el plugin, el servidor y el banner
import { defineConsent } from '@be-partner-labs/payload-consent'

export const consent = defineConsent({
  categories: ['analytics'],
  cookieName: 'site_consent', // por defecto `consent`
  policyVersion: '2026-12', // cambiarla vuelve a preguntar
})
```

```ts
// payload.config.ts
import { consentPlugin } from '@be-partner-labs/payload-consent'
import { createRateLimiter } from '@be-partner-labs/payload-security'

const isRateLimited = createRateLimiter({ windowMs: 60_000, max: 20 })

plugins: [
  consentPlugin({
    consent,
    rateLimit: (req) =>
      isRateLimited(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'),
  }),
]
```

```tsx
// app/(frontend)/layout.tsx — analytics solo con consentimiento
import { hasConsent } from '@be-partner-labs/payload-consent'
import { getConsent } from '@be-partner-labs/payload-consent/next'

const state = await getConsent(consent)
const loadAnalytics = hasConsent(state, 'analytics')
```

```tsx
// app/(frontend)/layout.tsx — el banner, con la decisión leída en el servidor (sin parpadeo)
;<ConsentBar initial={state} />

// ConsentBar.tsx
;('use client')
import { ConsentProvider } from '@be-partner-labs/payload-consent/react'
import { ConsentBanner, ConsentPreferencesButton } from '@be-partner-labs/payload-consent/ui'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export const ConsentBar = ({ initial }) => {
  const router = useRouter()
  const t = useTranslations('consent') // o los textos de payload-site-texts
  return (
    // router.refresh(): el layout vuelve a leer la cookie y carga o saca analytics
    <ConsentProvider consent={consent} initial={initial} onChange={() => router.refresh()}>
      <ConsentBanner
        labels={{
          title: t('title'),
          description: t('description'),
          acceptAll: t('acceptAll'),
          reject: t('reject'),
          preferences: t('preferences'),
          save: t('save'),
          necessary: t('necessary'),
          necessaryDescription: t('necessaryDescription'),
          policy: t('policy'),
        }}
        categories={{
          analytics: { label: t('analytics'), description: t('analyticsDescription') },
        }}
        policyHref={localizedPolicyPath}
        renderLink={(props) => <Link {...props} />}
      />
      <ConsentPreferencesButton label={t('reopen')} />
    </ConsentProvider>
  )
}
```

Sin `/ui`, `useConsent()` (`/react`) da el estado y las acciones para un banner propio: `state`, `decided`, `open`, `expanded`, `draft`, `setDraft`, `acceptAll`, `reject`, `save`, `expand`, `reopen`. Cada decisión escribe la cookie (`Secure` en https), manda el log sin esperarlo (`keepalive`) y llama a `onChange`.

## Opciones

**`defineConsent`**: `categories`, `cookieName` (`consent`), `maxAge` en segundos (un año), `policyVersion`. Devuelve `parse`, `decide`, `serialize` y `cookie`. Fuera de la definición: `hasConsent(state, category)` (sin decisión es no) y `newConsentId()`.

**`consentPlugin`**:

| Opción           | Por defecto                | Qué                                                                        |
| ---------------- | -------------------------- | -------------------------------------------------------------------------- |
| `consent`        | —                          | La definición de `defineConsent`.                                          |
| `slug`           | `consent-logs`             | Slug de la colección.                                                      |
| `endpointPath`   | `/record`                  | Path del endpoint bajo la colección.                                       |
| `rateLimit`      | sin límite                 | `(req) => boolean`: `true` responde 429.                                   |
| `access`         | el de Payload (con sesión) | `read` y `delete`. Crear y editar por API están siempre cerrados.          |
| `categoryLabels` | la clave                   | Rótulo de cada categoría en el admin.                                      |
| `overrides`      | —                          | Cualquier otra opción de la colección (labels, grupo del admin), al final. |

**`getConsent(consent)`** (`/next`): la decisión desde la cookie del request, o `null`.

**`ConsentProvider`** (`/react`): `consent`, `initial` (de `getConsent`), `endpoint` (`/api/consent-logs/record`; `false` sin log), `onChange`.

**`ConsentBanner`** (`/ui`): `labels` (todos los textos; el paquete no trae ninguno), `categories` (rótulo y descripción de cada una), `policyHref`, `renderLink`, `className`. Rechazar está al mismo nivel que aceptar, y en preferencias cada categoría empieza apagada. No se muestra después de decidir.

**`ConsentPreferencesButton`** (`/ui`): `label` (nombre accesible), `children` (por defecto un ícono neutro). Solo aparece después de una decisión, para volver a abrir las preferencias.

Estilos neutros (colores del sistema, `Canvas`/`CanvasText`), ajustables con custom properties: `--consent-background`, `--consent-color`, `--consent-border-color`, `--consent-accent`, `--consent-accent-color`, `--consent-radius`, `--consent-shadow`, `--consent-inset`, `--consent-gap`, `--consent-z-index`, `--consent-font`.

## Límites

- Si el sitio usa `@be-partner-labs/payload-audit`, el endpoint aparece como `endpoint-unreviewed`: declararlo en `reviewedEndpoints` (`'consent-logs:POST /record'`).
- El texto del banner y la política de cookies son del sitio y conviene que los valide su asesor legal: el paquete da la mecánica, no el texto.
