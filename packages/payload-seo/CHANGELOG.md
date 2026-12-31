# @be-partner-labs/payload-seo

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

## 0.14.0

No changes in this release.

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
