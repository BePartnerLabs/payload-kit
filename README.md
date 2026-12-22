# payload-kit

Paquetes `@be-partner-labs/payload-*`: plugins y piezas reutilizables para sitios Payload CMS, hechos por [Be Partner Labs](https://bepartnerlabs.com).
Se publican en npm, todos con la misma versión (changesets). Licencia MIT.

## Paquetes

| Paquete                                                              | Qué hace                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [`@be-partner-labs/payload-redirects`](packages/payload-redirects)   | Redirects 301/302 con rutas normalizadas y tabla para el proxy           |
| [`@be-partner-labs/payload-seo`](packages/payload-seo)               | JSON-LD, metadata de Next y plugin SEO oficial con defaults              |
| [`@be-partner-labs/payload-security`](packages/payload-security)     | Tope de lecturas anónimas, rate limit y rutas ocultas tras el login      |
| [`@be-partner-labs/payload-audit`](packages/payload-audit)           | Auditoría de accesos y endpoints de la config, en el CI del sitio        |
| [`@be-partner-labs/payload-site-texts`](packages/payload-site-texts) | Textos fijos del sitio editables desde `/admin`, con validación y caché  |
| [`@be-partner-labs/payload-consent`](packages/payload-consent)       | Consentimiento de cookies con log de prueba y lectura en el servidor     |
| [`@be-partner-labs/payload-proposals`](packages/payload-proposals)   | Propuestas de diseño en producción, solo con sesión del admin            |
| [`@be-partner-labs/payload-analytics`](packages/payload-analytics)   | Tags de medición (GA4, Meta Pixel) y eventos web, tras el consentimiento |
| [`@be-partner-labs/payload-hello`](packages/payload-hello)           | Plugin mínimo de prueba del pipeline de publicación                      |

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
2. Para sacar versión: `pnpm version-packages` (sube versiones y escribe los `CHANGELOG.md`), PR a `main`. **Mergear ese PR antes de publicar**: un release publica lo que hay en `main`.
3. Ajustar el borrador del release: tag y título `v<versión>`, la que quedó en los `package.json`; no el número que propone release-drafter.
4. Al publicar el release, `publish.yml` publica en npm las versiones que todavía no están, con trusted publishing (OIDC, sin token) y provenance.
5. Aprobar en npmjs.com las versiones que quedan _staged_ y revisar el resumen del workflow: lista cada paquete como publicado, ya publicado o fallido.

Si un paquete falla, el workflow igual intenta los demás y termina en rojo con la lista de los que fallaron. Se arregla la causa y se vuelve a correr el job: salta lo ya publicado. Un 404 en `npm publish` casi siempre es el trusted publisher del paquete (vencido o que no calza con `BePartnerLabs` / `payload-kit` / `publish.yml` / environment `publish`): se borra y se crea de nuevo en _Settings › Trusted publishing_ del paquete.

**Paquete nuevo:** npm no deja configurar el trusted publisher de un paquete que no existe. La primera versión se publica a mano (`command npm publish --access public --provenance=false` desde su carpeta, después de `pnpm build`), se aprueba y se configura su trusted publisher; desde la siguiente versión la publica el workflow.

**Todos los paquetes llevan la misma versión** (`fixed` en `.changeset/config.json`): una versión sube todos, aunque alguno no tenga cambios (su CHANGELOG dice «No changes in this release»). Así un sitio usa `payload-kit vX` en todos sus paquetes y no tiene que cruzar compatibilidades. El grupo es `@be-partner-labs/payload-*`; el sandbox se llama `@be-partner-labs/sandbox` para quedar fuera.

`payload` (`^3.94.0`) y `next` (`>=16.4.0 <17`, cuando el paquete lo usa) van como `peerDependencies`: el sitio trae su versión.
