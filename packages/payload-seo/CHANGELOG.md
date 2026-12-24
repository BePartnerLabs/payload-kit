# @be-partner-labs/payload-seo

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

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

### Minor Changes

- `/next`: `createMetadata` (generateMeta with title, share and image cascades; mergeOpenGraph). `/plugin`: `seoPlugin` wraps `@payloadcms/plugin-seo` with default generateTitle/generateURL and optional `ogTitle`/`ogDescription` share fields.
- Public on npm under the `@be-partner-labs` scope (was `@bepartnerlabs` on GitHub Packages), MIT license, published with provenance. Install with `pnpm add @be-partner-labs/payload-<name>`; no token or `.npmrc` needed.

## 0.1.0

### Minor Changes

- New package. `createJsonLd(site)` returns schema.org generators (organization, website, article, collectionList, breadcrumb, faqPage, service); plus `jsonLdString` and `absoluteUrl`.
