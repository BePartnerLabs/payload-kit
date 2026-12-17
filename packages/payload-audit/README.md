# @be-partner-labs/payload-audit

Auditoría de seguridad de la config de Payload para correr en el CI del sitio. No usa base de datos ni red: evalúa las funciones de acceso como las vería un visitante sin sesión y compara el resultado con lo que el sitio declara público a propósito. Si mañana alguien abre una colección sin querer, el test falla antes del merge.

```ts
// tests/security.int.test.ts
import { auditConfig, formatFindings } from '@be-partner-labs/payload-audit'
import config from '@payload-config'

it('has no access holes', async () => {
  const findings = await auditConfig(config, {
    public: {
      pages: { read: 'filtered' }, // solo lo publicado
      media: { read: 'open' },
      'consent-logs': { create: 'open' },
      header: { read: 'open' },
    },
    reviewedEndpoints: {
      'claims:POST /resync': 'verifica req.user',
    },
  })
  expect(findings, formatFindings(findings)).toEqual([])
})
```

## Qué revisa

| Código                     | Severidad     | Qué                                                                                                                                                                                                                                    |
| -------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public-access`            | critical/high | Un visitante sin sesión puede leer, crear, editar o borrar más de lo declarado. Crear, editar y borrar, y cualquier acceso a una colección de auth, son `critical`.                                                                    |
| `sensitive-field-readable` | critical      | Un campo sensible (`email`, `password`, `hash`, `salt`, `apiKey`, `token`, `accessToken`, `refreshToken`, `resetPasswordToken`, `_verificationToken`, `secret`) se lee sin sesión. Se busca también dentro de groups, arrays y blocks. |
| `access-error`             | high          | Una función de acceso lanzó un error.                                                                                                                                                                                                  |
| `endpoint-unreviewed`      | high          | Un endpoint propio (de la colección, global, config o de un plugin) que nadie revisó.                                                                                                                                                  |
| `cors-wildcard`            | high          | `cors` acepta cualquier origen.                                                                                                                                                                                                        |
| `graphql-enabled`          | medium        | GraphQL está encendido sin declararlo.                                                                                                                                                                                                 |
| `graphql-introspection`    | medium        | Introspección encendida en producción.                                                                                                                                                                                                 |
| `graphql-playground`       | medium        | Playground servido en producción.                                                                                                                                                                                                      |
| `csrf-empty`               | medium        | La lista de `csrf` está vacía: la cookie de sesión se acepta desde cualquier origen.                                                                                                                                                   |
| `expectation-stale`        | low           | Lo declarado es más abierto que la config, o el slug ya no existe.                                                                                                                                                                     |
| `endpoint-review-stale`    | low           | Un endpoint revisado que ya no existe.                                                                                                                                                                                                 |

Cada acceso queda en uno de tres niveles: `closed` (`false`), `filtered` (devuelve una query, p. ej. `{ _status: { equals: 'published' } }`) y `open` (`true` o una query vacía). Lo no declarado se espera `closed`. Colecciones: `read`, `create`, `update`, `delete`. Globals: `read`, `update`. También se auditan las colecciones que agregan los plugins y las internas de Payload.

Los campos sensibles solo se revisan si la colección se puede leer. Un campo `hidden` o con `access.read` cerrado (propio o de su group) no cuenta.

## Opciones

| Opción              | Qué                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `public`            | Por slug, qué puede hacer el visitante a propósito: `{ read?, create?, update?, delete? }` con `'filtered'` u `'open'`.   |
| `reviewedEndpoints` | `'<slug>:<MÉTODO> <path>'` (o `'root:…'` para los de la config) → por qué está bien.                                      |
| `sensitiveFields`   | Nombres extra de campos sensibles.                                                                                        |
| `allowFields`       | Campos sensibles públicos a propósito: `'<slug>.<path>'`, p. ej. `'team.contact.email'`.                                  |
| `allow`             | `{ graphQL?: true, emptyCsrf?: true }` para lo que el sitio mantiene a propósito.                                         |
| `payload`           | Una instancia de Payload, para funciones de acceso que consultan `req.payload`. Sin ella se reportan como `access-error`. |

## Límites

- **Los endpoints propios no se ejecutan** (pueden tener efectos, como un resync): solo se listan. Revisarlos es de una persona. Un endpoint propio en la misma ruta que uno de Payload (p. ej. `GET /:id`) no se detecta.
- **Solo el visitante sin sesión.** Usuarios con roles (p. ej. el cliente de un ecommerce) vienen en una versión siguiente.
- **Accesos que dependen de `req.query`** o del contexto (p. ej. el `secret` de un carro de invitado) se evalúan con una query vacía.
- **Fuera de alcance:** route handlers de Next (`app/**/route.ts`) y llamadas a la Local API con `overrideAccess: true`. Esos van con sus propios tests.
- Las rutas por defecto de Payload son las de 3.x.

`formatFindings(findings)` da una línea por hallazgo, para el mensaje del test o un log de CI.
