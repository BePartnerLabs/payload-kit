# @be-partner-labs/payload-audit

## 0.12.2

### Patch Changes

- 51e70f4: payload-forms: an optional upload left empty (`undefined`, `null`, `''`) is dropped instead of refused as `unknownField`; a file Payload refuses (a malformed PDF) is a 400 `fileType` on that field, not a 503; stored files get a random prefix so two phones' `image.jpg` don't collide; `progress` is cleared after a failed upload; `DEFAULT_ATTACHMENT_TYPES` is a plain `string[]`. All packages now ship their `src`, so the published sourcemaps resolve.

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
