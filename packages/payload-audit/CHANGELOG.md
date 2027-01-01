# @be-partner-labs/payload-audit

## 0.18.0

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.1

No changes in this release.

## 0.16.0

### Minor Changes

- 6eec442: En Payload 4 revisa `@payloadcms/plugin-mcp`: avisa si el visitante o una persona puede usar MCP sin declararlo (`mcp-access`), pide revisar las tools, prompts y resources propios, y avisa si no pudo leer el plugin (`mcp-unreadable`). En Payload 3 no cambia nada.

## 0.15.0

### Minor Changes

- a817bd1: Accepts Payload 4 (`4.0.0-beta.15`) as well as 3. Experimental while Payload 4 is in beta: pin its exact version.

### Patch Changes

- a817bd1: Knows the endpoints Payload 4 adds by itself, so it does not report them as custom.

## 0.14.0

### Minor Changes

- 7cab9ab: Audits `readVersions` on every collection and global with versions. Without `access.readVersions`, Payload lets anyone with a session read the versions, unpublished drafts included: the audit now reports it for a persona with a session. A site with this hole will see its audit fail after updating: set `access.readVersions`, or declare it in the persona's `allowed` if it is on purpose.

### Patch Changes

- 7cab9ab: Access functions that only read `req.payload.config` or `req.payload.collections` no longer need the `payload` option. This includes the admins-only default of the other packages since 0.13.0, which was reported as `access-error` for a persona with a session.

## 0.13.0

No changes in this release.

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

### Minor Changes

- 65da9ea: `auditConfig` audits personas besides the anonymous visitor (a logged-in customer, a guest with a cart secret in the query, an MCP API key), each starting from `public` plus its own `allowed`. New findings: `persona-access`, `privileged-field-writable` (`roles` by default, configurable with `privilegedFields`) wherever the visitor or a persona can create or update, and `mcp-exposure` / `mcp-tool-unreviewed` against `@payloadcms/plugin-mcp` 3.x's API key collection (`mcp` option).
- 23c3f3c: New package: `auditConfig(config, options)` audits a Payload config as an anonymous visitor in the site's CI, with no database or network. Reports undeclared public access (read, create, update, delete), sensitive fields readable without a session, access functions that throw, custom endpoints nobody reviewed, and GraphQL, CORS and CSRF settings. `formatFindings` prints one line per finding.
