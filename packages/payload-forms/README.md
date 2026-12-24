# @be-partner-labs/payload-forms

Formularios del [Form Builder de Payload](https://payloadcms.com/docs/plugins/form-builder) a prueba de bots y de scripts. Por defecto el plugin deja el `create` de `form-submissions` abierto: cualquiera puede mandar envíos sin límite, con campos que el formulario no declara y valores sin revisar.

- **Una sola validación.** Las mismas reglas en el navegador (cortesía) y en el servidor (lo que vale, porque el endpoint es público).
- **Antibots baratos primero.** Honeypot y tiempo mínimo de llenado antes de tocar la base, y Cloudflare Turnstile si el sitio lo usa.
- **De dónde vino el lead.** La página y la campaña, anotadas por el servidor para todos los formularios.
- **Sin integraciones.** Monday, Odoo o un CRM los conecta cada sitio.

Trae el core (funciones puras), el plugin, que cierra el `create` público y agrega el endpoint de envío, y `/react`, hooks sin UI para enviar a ese endpoint desde el navegador. Los webhooks vienen después.

```sh
pnpm add @be-partner-labs/payload-forms
```

## El plugin

```ts
// payload.config.ts
import { secureFormBuilder } from '@be-partner-labs/payload-forms'
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'

plugins: [
  formBuilderPlugin(
    secureFormBuilder(
      { fields: { payment: false } }, // las opciones de siempre del form-builder
      {
        rateLimit: (req) => !allow(clientIp(req.headers) ?? 'unknown'), // true = rechazar (429)
        turnstileSecret: process.env.TURNSTILE_SECRET_KEY, // o una función que lo lea de un global
        afterSubmit: [syncToCrm], // lo propio del sitio
      },
    ),
  ),
]
```

`secureFormBuilder` devuelve las opciones de `formBuilderPlugin`: el sitio sigue llamando al plugin con su versión y sus campos propios.

- **Sin `create` público** en `form-submissions`, aunque el sitio lo abra: los envíos entran por `POST /api/form-submissions/submit`. Read, update y delete quedan para usuarios logueados (update cerrado), salvo que el sitio los defina.
- **`forms` cerrado a la API** salvo que el sitio defina su `read`: un formulario guarda los correos de notificación. La página lo lee en el servidor con `getPublicForm(payload, id)`, que devuelve solo lo que necesita (título, campos, botón, confirmación, `requiresConsent`).
- **Consentimiento.** `requiresConsent` en el formulario: la página muestra una casilla obligatoria `consent`, el endpoint la exige y cada envío guarda `consentGiven` y `consentAt` (solo lectura) como prueba.
- **En el admin, por campo:** tipo de valor en los de texto (texto, teléfono, web), texto de ejemplo y autocompletar del navegador elegido de una lista (un token mal escrito falla en silencio). Etiquetas en inglés y español (`labels`).
- Agregarlo necesita una migración: columnas nuevas en `forms`, en sus bloques y en `form-submissions`.

### Fuera de `/api`: una route de Next

Si el sitio necesita el endpoint en otra ruta (por ejemplo, porque su firewall cierra `/api` durante un release con migración), `createSubmitRoute` corre el mismo endpoint que registró `secureFormBuilder`, con sus opciones:

```ts
// app/(frontend)/forms/submit/route.ts
import { createSubmitRoute } from '@be-partner-labs/payload-forms'
import config from '@payload-config'
import { getPayload } from 'payload'

export const POST = createSubmitRoute({ payload: () => getPayload({ config }) })
```

En el navegador: `useFormSubmission({ form, endpoint: '/forms/submit' })`.

**Idioma de los correos.** El form-builder manda los correos en el idioma del envío. Pasa `useFormSubmission({ form, locale })` (agrega `?locale=` al endpoint): el create recibe ese locale, tanto en `/api` como en `createSubmitRoute`. Sin locale, Payload usa el default.

### El endpoint

```json
POST /api/form-submissions/submit
{ "form": 12, "submissionData": [{ "field": "email", "value": "ana@example.cl" }],
  "honeypot": "", "renderedAt": 1766500000000, "turnstileToken": "…" }
```

En orden: rate limit (429) → honeypot y tiempo (201 sin guardar nada) → Turnstile si hay secret (403) → el formulario (400 `unknownForm`) → validación contra sus campos (400 con `issues`) → normalización y origen del lead → el envío (con el access saltado: la colección rechaza creates públicos) → `afterSubmit`. Responde `{ ok: true, id }`, nunca el documento.

`afterSubmit` corre con el envío ya guardado: el create usa su propio request y su propia transacción, con commit antes de seguir. Por eso los hooks de `form-submissions` del sitio no reciben el request del visitante (headers, IP); lo que necesiten de él va en `afterSubmit`, que sí recibe `req`. Si uno falla, por ejemplo porque el CRM está caído, queda en el log y no deshace el envío. Los correos del form-builder siguen saliendo como siempre.

| Opción            | Por defecto      | Qué                                                                  |
| ----------------- | ---------------- | -------------------------------------------------------------------- |
| `rateLimit`       | —                | `(req) => boolean`: true rechaza con 429. El limitador es del sitio. |
| `turnstileSecret` | —                | El secret, o una función que lo lee. Sin secret, Turnstile apagado.  |
| `minFillMs`       | 3000             | Más rápido que esto es un script.                                    |
| `limits`          | 200 / 5000       | Largo máximo de texto y textarea.                                    |
| `leadOrigin`      | `utm_*`          | Opciones de `leadOrigin`, o `false` para no guardarlo.               |
| `afterSubmit`     | —                | `({ payload, req, submission, form }) => …`, después de guardar.     |
| `path`            | `/submit`        | Ruta del endpoint en la colección de envíos.                         |
| `labels`          | inglés y español | Etiquetas del admin.                                                 |

Si el sitio corre `payload-audit`, el endpoint va en `reviewedEndpoints` (es público a propósito).

## En el navegador: `/react`

Hooks sin componentes: el HTML, los estilos y los textos son del sitio. Necesitan `react` 19 (peer opcional).

```tsx
'use client'
import { useFormSubmission, useTurnstile } from '@be-partner-labs/payload-forms/react'

export function ContactForm({ form, siteKey }: { form: PublicForm; siteKey?: string }) {
  const [open, setOpen] = useState(false)
  const turnstile = useTurnstile(siteKey, { active: open }) // sin siteKey no hace nada
  const { submit, status, error, issueFor, honeypotProps } = useFormSubmission({
    form: form.id,
    turnstile,
  })

  return (
    <form
      onFocus={() => setOpen(true)}
      onSubmit={async (event) => {
        event.preventDefault()
        await submit(Object.fromEntries(new FormData(event.currentTarget)))
      }}
    >
      <input {...honeypotProps} />
      <input name="email" type="email" aria-invalid={Boolean(issueFor('email'))} />
      {issueFor('email') && <p>{texts.errors[issueFor('email')]}</p>}
      <div ref={turnstile.ref} />
      <button disabled={status === 'sending'}>{form.submitButtonLabel}</button>
      {status === 'done' && <p>{form.confirmationMessage}</p>}
    </form>
  )
}
```

- **`useFormSubmission({ form, endpoint?, turnstile? })`** envía a `/api/form-submissions/submit` con el campo trampa, la hora en que se mostró el formulario y el token. Devuelve `submit(valores)` (un objeto o `[{ field, value }]`; los arrays se unen con coma), `status` (`idle`, `sending`, `done`, `error`), `error` e `issues` como códigos (`issueFor(campo)`), `honeypotProps` y `reset()`.
- **`honeypotProps`** va en un `<input>` dentro del `<form>`: queda fuera de la pantalla, sin foco con Tab, oculto a lectores de pantalla y sin autocompletar. Una persona no lo llena; un bot sí.
- **Códigos de `error`:** `invalid` (mira `issues`), `rateLimited`, `botCheckFailed`, `unknownForm`, `invalidBody`, `notStored`, `network`. Los textos los pone el sitio.
- **`useTurnstile(siteKey, { active })`** es opcional. Carga el script de Cloudflare una vez por página y dibuja el widget solo cuando `active` (por ejemplo, al enfocar el formulario): una página con varios formularios no carga un desafío por cada uno. El token sirve una vez: `useFormSubmission` lo resetea después de cada intento. Si el script no carga, el formulario igual se envía y el servidor decide.
- `submit` deja fuera los inputs que no son campos: el campo trampa y el que agrega el widget de Turnstile (`RESERVED_INPUTS`). Así `new FormData(form)` funciona tal cual.
- `reset()` vuelve a `idle` para reintentar y conserva la hora en que se mostró el formulario: un reintento rápido no se confunde con un script.
- Un checkbox cuenta como marcado si llega `true`, `"on"` (el checkbox nativo) o `"true"` (`isChecked`). La validación y el guardado lo leen igual, también el consentimiento.
- `validateSubmission` y `validateValue` también salen de `/react`, para validar antes de enviar con las mismas reglas del servidor (sirven con `react-hook-form`).

## Validación

```ts
import { normalizeSubmission, validateSubmission } from '@be-partner-labs/payload-forms'

const issues = validateSubmission(form.fields, submissionData)
// [{ field: 'email', code: 'email' }, { field: 'isAdmin', code: 'unknownField' }, { field: 'name', code: 'required' }]
if (issues.length === 0) data = normalizeSubmission(form.fields, submissionData)
```

- `validateSubmission(fields, data, limits?)` revisa cada valor, rechaza campos que el formulario no declara (un script no puede inventar columnas) y encuentra los requeridos que ni siquiera vinieron.
- `validateValue(field, value, limits?)` revisa uno: sirve como regla de `react-hook-form` (`validate: (v) => validateValue(field, v) ?? true`).
- Devuelven **códigos**, no mensajes: cada sitio los traduce (o los pone en `payload-site-texts`).
- Los bloques sin `name` (un `message`, un campo propio que no envía valor, como un buscador de dirección) se ignoran. Un tipo de bloque que no conoce solo revisa `required`.

| Código         | Cuándo                                                                             |
| -------------- | ---------------------------------------------------------------------------------- |
| `required`     | Requerido y vacío, o un checkbox requerido sin marcar.                             |
| `email`        | Sin dominio con punto (`a@b`).                                                     |
| `phone`        | Campo de texto con `valueType: 'phone'` que no parece teléfono.                    |
| `website`      | `valueType: 'website'` sin dominio con punto. Acepta `example.com` sin `https://`. |
| `number`       | No es un número.                                                                   |
| `date`         | No es lo que manda `<input type="date">` o `datetime-local`.                       |
| `maxLength`    | Texto de más de 200 caracteres, textarea de más de 5000 (`limits` los cambia).     |
| `unknownField` | El formulario no declara ese campo.                                                |

`normalizeSubmission` deja los valores como se guardan: texto sin espacios de más, teléfonos con solo `+` y dígitos, webs con su `https://`, y `''` en vez de `null` (un grupo de radios sin elegir manda `null`, y una columna NOT NULL rechazaría el envío entero).

## Antibots

```ts
import { inspectEnvelope, verifyTurnstile } from '@be-partner-labs/payload-forms'

const verdict = inspectEnvelope({ honeypot: body.honeypot, renderedAt: body.renderedAt })
if (!verdict.ok) return Response.json({ ok: true }, { status: 201 }) // como si funcionara, sin guardar nada

const human = await verifyTurnstile({ token: body.turnstileToken, secret, ip, onUnavailable: logError })
if (!human) return Response.json({ error: 'Bot verification failed.' }, { status: 403 })
```

- `inspectEnvelope`: el honeypot es un campo oculto que una persona nunca llena; `renderedAt` es cuándo se mostró el formulario, y más rápido que `minFillMs` (3 s por defecto) es un script. Si falla, conviene responder como si hubiera funcionado: un bot que aprende qué lo delató se adapta.
- `verifyTurnstile`: sin token o con uno rechazado, `false`. Si Cloudflare no responde (caída, timeout de 5 s), `true` y llama a `onUnavailable`: una caída de Cloudflare no debería botar todos los formularios del sitio, y el honeypot, el tiempo y el rate limit siguen activos. El secret lo pasa el sitio; el paquete no lee variables de entorno.

## Origen del lead

```ts
import { leadOrigin } from '@be-partner-labs/payload-forms'

submissionData: [...data, ...leadOrigin(req)]
// [{ field: 'lead-source-page', value: '/contacto' }, { field: 'lead-utm-source', value: 'newsletter' }]
```

- La página desde la que se envió, sin query string, **solo si el `referer` es del mismo sitio**: uno ajeno es lo que un tercero quiera escribir.
- Las cookies de campaña: por defecto las cinco `utm_*`, como `lead-utm-source`, `lead-utm-medium`… El paquete solo las lee; guardarlas desde el query string es de un middleware del sitio. `cookies` cambia cuáles y con qué nombre (`{ machine_id: 'lead-machine-id' }`).
- Los valores vienen del navegador: se les quitan caracteres de control y se cortan en 200 (`maxLength`).
- El prefijo `lead-` evita chocar con un campo que un editor haya creado.
