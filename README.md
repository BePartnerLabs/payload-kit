# payload-kit

[![tests](https://github.com/BePartnerLabs/payload-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/BePartnerLabs/payload-kit/actions/workflows/ci.yml?query=branch%3Amain)

Paquetes `@be-partner-labs/payload-*`: plugins y piezas reutilizables para sitios Payload CMS, hechos por [Be Partner Labs](https://bepartnerlabs.com).
Se publican en npm, todos con la misma versión (changesets). Licencia MIT.

## Paquetes

| Paquete                                                                            | Qué hace                                                                         | Última publicada                                                                                                                                                      |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@be-partner-labs/payload-redirects`](packages/payload-redirects)                 | Redirects 301/302 con rutas normalizadas y tabla para el proxy                   | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-redirects?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-redirects)                 |
| [`@be-partner-labs/payload-seo`](packages/payload-seo)                             | JSON-LD, metadata de Next y plugin SEO oficial con defaults                      | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-seo?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-seo)                             |
| [`@be-partner-labs/payload-security`](packages/payload-security)                   | Tope de lecturas anónimas, rate limit y rutas ocultas tras el login              | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-security?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-security)                   |
| [`@be-partner-labs/payload-audit`](packages/payload-audit)                         | Auditoría de accesos y endpoints de la config, en el CI del sitio                | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-audit?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-audit)                         |
| [`@be-partner-labs/payload-site-texts`](packages/payload-site-texts)               | Textos fijos del sitio editables desde `/admin`, con validación y caché          | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-site-texts?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-site-texts)               |
| [`@be-partner-labs/payload-consent`](packages/payload-consent)                     | Consentimiento de cookies con log de prueba y lectura en el servidor             | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-consent?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-consent)                     |
| [`@be-partner-labs/payload-proposals`](packages/payload-proposals)                 | Propuestas de diseño en producción, solo con sesión del admin                    | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-proposals?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-proposals)                 |
| [`@be-partner-labs/payload-analytics`](packages/payload-analytics)                 | Tags de medición (GA4, Meta Pixel) y eventos web, tras el consentimiento         | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-analytics?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-analytics)                 |
| [`@be-partner-labs/payload-forms`](packages/payload-forms)                         | Form Builder a prueba de bots: validación compartida, antibots y origen del lead | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-forms?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-forms)                         |
| [`@be-partner-labs/payload-cloudflare-images`](packages/payload-cloudflare-images) | Recortes, calidad y formato con Cloudflare Image Transformations                 | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-cloudflare-images?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-cloudflare-images) |
| [`@be-partner-labs/payload-seasons`](packages/payload-seasons)                     | Temporadas del año: fechas en el admin y `data-season` en `<html>`               | [![npm](https://img.shields.io/npm/v/@be-partner-labs/payload-seasons?label=npm)](https://www.npmjs.com/package/@be-partner-labs/payload-seasons)                     |

Cada paquete tiene un `README.md` (uso) y un `REQUIREMENTS.md` (qué tiene que tener el sitio que lo instala).

## Usar un paquete en un sitio

Los paquetes son públicos en npm: no hace falta token ni `.npmrc`.

```sh
pnpm add @be-partner-labs/payload-<nombre>
```

Si el sitio usa `minimumReleaseAge` en `pnpm-workspace.yaml` y necesita una versión recién publicada, puede excluir nuestros paquetes:

```yaml
minimumReleaseAgeExclude:
  - "@be-partner-labs/*"
```

Cada versión se publica con [provenance](https://docs.npmjs.com/generating-provenance-statements): npm muestra el commit y el workflow que la construyeron.

## Cómo se extiende un paquete

Cada cliente puede usar la UI que trae el paquete, ajustarla o reemplazarla por la suya.

| Capa           | Entrada                      | Qué trae                                           | Cómo se cambia                                                              |
| -------------- | ---------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------- |
| Core           | `@be-partner-labs/payload-x` | Plugin de Payload, lógica, tipos. Sin React ni CSS | Opciones del plugin: slugs, campos extra, access, hooks                     |
| Headless       | `…/react`                    | Hooks y providers con estado y acciones            | El sitio arma su UI encima                                                  |
| UI por defecto | `…/ui`                       | Componentes listos, hechos sobre los mismos hooks  | 1. tokens CSS · 2. props y slots · 3. reemplazo total usando solo los hooks |

- La UI por defecto es neutra (sin marca BPL ni de cliente), sin textos fijos (props o `payload-site-texts`) y se estiliza solo con CSS y custom properties (`--<paquete>-*` públicas, `--_*` privadas).
- Lo que importa por cumplimiento o integridad (registro, bloqueo, validación) vive en el core y los hooks: una UI propia no puede saltárselo.
- Los componentes del admin se reemplazan por path, igual que los de Payload.

## Desarrollo

Node 26.13.1+ y pnpm 11.

```sh
pnpm install
pnpm lint        # biome
pnpm build
pnpm typecheck
pnpm test        # vitest: unit tests + sandbox integration tests
pnpm sandbox:dev # Payload local con los paquetes del repo, ver sandbox/README.md
```

## Versionar y publicar

1. Cada PR que cambia un paquete suma un changeset: `pnpm changeset`.
2. Con changesets pendientes, `version.yml` abre (y mantiene al día) el PR «chore: version packages», que sube las versiones y escribe los `CHANGELOG.md`. **Mergear ese PR antes de publicar**: un release publica lo que hay en `main`. Lo abre el `GITHUB_TOKEN`, así que no corre el CI: solo cambia versiones y CHANGELOG, que ya pasaron CI en sus PRs.
3. El borrador del release se arma solo: tag y título `v<versión>` de los `package.json` (`scripts/kit-version.mjs`) y, arriba, la tabla con la versión y los cambios de cada paquete, sacados de su CHANGELOG. Si quedan changesets sin aplicar, la tabla lo avisa. Se rehace en cada push a `main` hasta que esa versión se publica: no se edita a mano.
4. Al publicar el release, `publish.yml` revisa que el tag sea la versión de los paquetes (si no, falla sin publicar) y `publish.yml` publica en npm las versiones que todavía no están, con trusted publishing (OIDC, sin token) y provenance.
5. Aprobar en npmjs.com las versiones que quedan _staged_ y revisar el resumen del workflow: lista cada paquete como publicado, ya publicado o fallido.

Si un paquete falla, el workflow igual intenta los demás y termina en rojo con la lista de los que fallaron. Se arregla la causa y se vuelve a correr el job: salta lo ya publicado. Para volver a correrlo sin release: _Actions › publish › Run workflow_ en `main`. Un 404 en `npm publish` casi siempre es el trusted publisher del paquete (vencido o que no calza con `BePartnerLabs` / `payload-kit` / `publish.yml` / environment `publish`): se borra y se crea de nuevo en _Settings › Trusted publishing_ del paquete.

**Paquete nuevo:** npm no deja configurar el trusted publisher de un paquete que no existe. La primera versión se publica a mano (`command npm publish --access public --provenance=false` desde su carpeta, después de `pnpm build`), se aprueba y se configura su trusted publisher **justo antes** de publicar el release que lo va a usar: npm hace expirar a las 48 h una configuración que no se usó en una publicación exitosa. Desde ahí la publica el workflow.

**Todos los paquetes llevan la misma versión** (`fixed` en `.changeset/config.json`): una versión sube todos, aunque alguno no tenga cambios (su CHANGELOG dice «No changes in this release»). Así un sitio usa `payload-kit vX` en todos sus paquetes y no tiene que cruzar compatibilidades. El grupo es `@be-partner-labs/payload-*`; el sandbox se llama `@be-partner-labs/sandbox` para quedar fuera.

`payload` (`^3.94.0 || ^4.0.0-beta.15`) y `next` (`>=16.4.0 <17`, cuando el paquete lo usa) van como `peerDependencies`: el sitio trae su versión.

## Payload 3 y 4

El mismo código sirve para las dos versiones, desde `main` y sin betas propias. **Payload 4 es experimental** mientras siga en beta: está probado con `4.0.0-beta.15`, y otra beta puede romper algo. Un sitio en v4 fija la versión exacta de Payload.

- El repo desarrolla con Payload 3. El CI corre build, typecheck y tests, con el sandbox, en las dos (job `payload-4`).
- Para probarlo local, en una copia del repo: `node scripts/use-payload.mjs 4.0.0-beta.15 && pnpm install --no-frozen-lockfile`.
- En v4, la Local API aplica el acceso por defecto: en paquetes y tests, `overrideAccess` va siempre explícito.
- En v4, las colecciones guardan versiones por defecto y las lee quien pueda leer el documento: una colección con `read` público define `readVersions`.
- En v4 se revisaron en el navegador los textos del sitio, el menú de propuestas y la lista de temporadas. Falta probar un sitio completo.
