# @be-partner-labs/payload-forms

Formularios del [Form Builder de Payload](https://payloadcms.com/docs/plugins/form-builder) a prueba de bots y de scripts. Por defecto el plugin deja el `create` de `form-submissions` abierto: cualquiera puede mandar envíos sin límite, con campos que el formulario no declara y valores sin revisar.

- **Una sola validación.** Las mismas reglas en el navegador (cortesía) y en el servidor (lo que vale, porque el endpoint es público).
- **Antibots baratos primero.** Honeypot y tiempo mínimo de llenado antes de tocar la base, y Cloudflare Turnstile si el sitio lo usa.
- **De dónde vino el lead.** La página y la campaña, anotadas por el servidor para todos los formularios.
- **Sin integraciones.** Monday, Odoo o un CRM los conecta cada sitio.

Esta versión trae el core: funciones puras, sin Payload ni React. El plugin (que cierra el `create` público y agrega el endpoint de envío), los webhooks y los hooks de React vienen después.

```sh
pnpm add @be-partner-labs/payload-forms
```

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
