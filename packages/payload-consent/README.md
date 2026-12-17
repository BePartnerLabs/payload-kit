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

Hasta que llegue el banner del paquete (`/react` y `/ui`), el sitio guarda una decisión así:

```ts
const state = consent.decide({ analytics: true })
document.cookie = consent.cookie(state, { secure: location.protocol === 'https:' })
fetch('/api/consent-logs/record', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ consentId: state.id, choices: state.choices }),
})
```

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

## Límites

- Si el sitio usa `@be-partner-labs/payload-audit`, el endpoint aparece como `endpoint-unreviewed`: declararlo en `reviewedEndpoints` (`'consent-logs:POST /record'`).
- El texto del banner y la política de cookies son del sitio y conviene que los valide su asesor legal: el paquete da la mecánica, no el texto.
- El banner (`/react`, `/ui`) llega en un próximo PR.
