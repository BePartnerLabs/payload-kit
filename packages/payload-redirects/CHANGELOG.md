# @be-partner-labs/payload-redirects

## 0.18.0

### Minor Changes

- fa0317e: El mínimo de Next sube de 16.4.0 a 16.4.5: las versiones anteriores de la 16.4 tienen fallas de seguridad publicadas. Un sitio con una de esas versiones actualiza Next antes de instalar.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.1

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

### Minor Changes

- a817bd1: Accepts Payload 4 (`4.0.0-beta.15`) as well as 3. Experimental while Payload 4 is in beta: pin its exact version.

### Patch Changes

- a817bd1: The redirects table is read with an explicit `overrideAccess: true`, so in Payload 4 it stays complete. Only who may enter the admin panel can read the versions of a redirect: in Payload 4 they are kept by default and were public. `overrides.access` still wins.

## 0.14.0

### Minor Changes

- fab28b6: `livePages` in `getRedirectEntries` also takes a list, so a redirect cannot hide a published page of any of those collections. Each one has its own `pathOf`, `select` and `locales`. Passing a single collection works as before.

## 0.13.0

### Minor Changes

- 6a81ef7: By default only who may enter the admin panel can create, edit or delete redirects, not any logged-in user. Reading them stays public. `overrides.access` still wins.

## 0.12.2

### Patch Changes

- 51e70f4: The package now ships its `src`, so the published sourcemaps resolve.

## 0.12.1

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.1

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

### Minor Changes

- Public on npm under the `@be-partner-labs` scope (was `@bepartnerlabs` on GitHub Packages), MIT license, published with provenance. Install with `pnpm add @be-partner-labs/payload-<name>`; no token or `.npmrc` needed.

## 0.1.1

### Patch Changes

- getRedirectEntries reads only `slug` from live pages by default (`livePages.select` to read more), instead of whole documents.

## 0.1.0

### Minor Changes

- first release (core): redirectsPlugin with 301/302 and normalized `from`, createPathNormalizer, buildRedirectEntries and getRedirectEntries.
- `/next` entry: createRedirectLookup for the proxy, redirectResponse (keeps the query string), createRedirectsRoute and revalidateRedirects.
