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

| Código                      | Severidad     | Qué                                                                                                                                                                                                                                    |
| --------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public-access`             | critical/high | Un visitante sin sesión puede leer, crear, editar o borrar más de lo declarado. Crear, editar y borrar, y cualquier acceso a una colección de auth, son `critical`.                                                                    |
| `sensitive-field-readable`  | critical      | Un campo sensible (`email`, `password`, `hash`, `salt`, `apiKey`, `token`, `accessToken`, `refreshToken`, `resetPasswordToken`, `_verificationToken`, `secret`) se lee sin sesión. Se busca también dentro de groups, arrays y blocks. |
| `access-error`              | high          | Una función de acceso lanzó un error.                                                                                                                                                                                                  |
| `endpoint-unreviewed`       | high          | Un endpoint propio (de la colección, global, config o de un plugin) que nadie revisó.                                                                                                                                                  |
| `cors-wildcard`             | high          | `cors` acepta cualquier origen.                                                                                                                                                                                                        |
| `graphql-enabled`           | medium        | GraphQL está encendido sin declararlo.                                                                                                                                                                                                 |
| `graphql-introspection`     | medium        | Introspección encendida en producción.                                                                                                                                                                                                 |
| `graphql-playground`        | medium        | Playground servido en producción.                                                                                                                                                                                                      |
| `csrf-empty`                | medium        | La lista de `csrf` está vacía: la cookie de sesión se acepta desde cualquier origen.                                                                                                                                                   |
| `persona-access`            | critical/high | Una persona (ver abajo) puede más de lo que declara. Mismo criterio de severidad que `public-access`.                                                                                                                                  |
| `privileged-field-writable` | critical      | El visitante o una persona puede crear o editar un documento y fijar un campo privilegiado (`roles` por defecto): podría darse permisos a sí mismo.                                                                                    |
| `mcp-exposure`              | critical/high | `@payloadcms/plugin-mcp` permite dar a las API keys una operación no declarada. `delete` es `critical`.                                                                                                                                |
| `mcp-tool-unreviewed`       | high          | Una tool propia de MCP que nadie revisó.                                                                                                                                                                                               |
| `expectation-stale`         | low           | Lo declarado es más abierto que la config, o el slug ya no existe.                                                                                                                                                                     |
| `endpoint-review-stale`     | low           | Un endpoint revisado que ya no existe.                                                                                                                                                                                                 |

Cada acceso queda en uno de tres niveles: `closed` (`false`), `filtered` (devuelve una query, p. ej. `{ _status: { equals: 'published' } }`) y `open` (`true` o una query vacía). Lo no declarado se espera `closed`. Colecciones: `read`, `readVersions`, `create`, `update`, `delete`. Globals: `read`, `readVersions`, `update`. También se auditan las colecciones que agregan los plugins y las internas de Payload.

`readVersions` cuenta solo con `versions` activado. **Si no se define, Payload deja leer las versiones, con los borradores sin publicar, a cualquiera con sesión**, aunque `read` esté cerrado o filtrado. Eso es en Payload 3; en Payload 4 las versiones vienen activadas y, sin `readVersions`, las lee quien pueda leer el documento. Si los clientes tienen cuenta, declara una persona con sesión (ver «Personas»): sin ella solo se audita al visitante sin sesión y esto no aparece.

Los campos sensibles solo se revisan si la colección o sus versiones se pueden leer. Un campo `hidden` o con `access.read` cerrado (propio o de su group) no cuenta.

## Opciones

| Opción              | Qué                                                                                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public`            | Por slug, qué puede hacer el visitante a propósito: `{ read?, readVersions?, create?, update?, delete? }` con `'filtered'` u `'open'`.                                             |
| `reviewedEndpoints` | `'<slug>:<MÉTODO> <path>'` (o `'root:…'` para los de la config) → por qué está bien.                                                                                               |
| `sensitiveFields`   | Nombres extra de campos sensibles.                                                                                                                                                 |
| `allowFields`       | Campos sensibles públicos a propósito: `'<slug>.<path>'`, p. ej. `'team.contact.email'`.                                                                                           |
| `allow`             | `{ graphQL?: true, emptyCsrf?: true }` para lo que el sitio mantiene a propósito.                                                                                                  |
| `personas`          | Otros visitantes por nombre: `{ user?, query?, context?, allowed? }`. Ver «Personas».                                                                                              |
| `privilegedFields`  | Campos que solo un admin puede escribir. Default `['roles']`.                                                                                                                      |
| `mcp`               | `{ expose?: { [slug]: ('find' \| 'create' \| 'update' \| 'delete')[] }, tools?: string[] }`. Ver «MCP».                                                                            |
| `payload`           | Una instancia de Payload, para funciones de acceso que consultan `req.payload`. Sin ella solo tienen `config` y `collections`; si usan otra cosa, se reportan como `access-error`. |

## Personas

Además del visitante sin sesión, se puede auditar cualquier otro visitante: un cliente con cuenta, un invitado con el `secret` de su carro, una API key de MCP. Cada persona parte de `public` y suma lo que declara en `allowed`. Lo que ya se reportó para el visitante sin sesión no se repite.

```ts
await auditConfig(config, {
  public: { products: { read: 'filtered' }, users: { create: 'open' }, carts: { create: 'open' } },
  personas: {
    customer: {
      user: { id: 'audit', collection: 'users', roles: ['customer'] },
      allowed: {
        users: { read: 'filtered', update: 'filtered' }, // solo su cuenta
        orders: { read: 'filtered' },
        addresses: { read: 'filtered', create: 'open', update: 'filtered', delete: 'filtered' },
        carts: { read: 'filtered', update: 'filtered' },
      },
    },
    guestCart: {
      user: null,
      query: { secret: 'any' },
      allowed: { carts: { read: 'filtered', update: 'filtered' } },
    },
  },
})
```

El `user` es lo que ve la función de acceso en `req.user`: con `collection` y lo que lean las reglas (`roles`, `id`). Una persona admin no tiene sentido: puede todo.

Los campos privilegiados (`roles` por defecto) se revisan para el visitante y cada persona donde puedan crear o editar: el signup público de `users` o un cliente editando su cuenta no pueden fijar `roles`.

## MCP

Si está `@payloadcms/plugin-mcp` (3.x), se lee su colección `payload-mcp-api-keys`: lo que el plugin deja otorgar a una key por colección y las tools propias. Todo tiene que estar declarado:

```ts
mcp: {
  expose: { machines: ['find'], media: ['find'] },
  tools: ['machine_update', 'media_update'], // revisadas: usan overrideAccess: false
}
```

Es el techo: qué tiene cada key de verdad se elige en el admin y vive en la base. Los endpoints `root:GET /mcp` y `root:POST /mcp` van en `reviewedEndpoints`. Para auditar lo que puede una key, una persona con `user: { id: 'audit', collection: 'payload-mcp-api-keys' }`.

## Límites

- **Los endpoints propios no se ejecutan** (pueden tener efectos, como un resync): solo se listan. Revisarlos es de una persona. Un endpoint propio en la misma ruta que uno de Payload (p. ej. `GET /:id`) no se detecta.
- **Accesos que dependen de `req.query` o del contexto** solo se evalúan con lo que declare una persona (`query`, `context`).
- **Fuera de alcance:** route handlers de Next (`app/**/route.ts`) y llamadas a la Local API con `overrideAccess: true`. Esos van con sus propios tests.
- Las rutas por defecto de Payload son las de 3.x y 4.0.0-beta.15.

`formatFindings(findings)` da una línea por hallazgo, para el mensaje del test o un log de CI.
