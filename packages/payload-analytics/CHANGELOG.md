# @be-partner-labs/payload-analytics

## 0.12.2

### Patch Changes

- 51e70f4: payload-forms: an optional upload left empty (`undefined`, `null`, `''`) is dropped instead of refused as `unknownField`; a file Payload refuses (a malformed PDF) is a 400 `fileType` on that field, not a 503; stored files get a random prefix so two phones' `image.jpg` don't collide; `progress` is cleared after a failed upload; `DEFAULT_ATTACHMENT_TYPES` is a plain `string[]`. All packages now ship their `src`, so the published sourcemaps resolve.
- Updated dependencies [51e70f4]
  - @be-partner-labs/payload-consent@0.12.2

## 0.12.1

### Patch Changes

- @be-partner-labs/payload-consent@0.12.1

## 0.12.0

### Patch Changes

- @be-partner-labs/payload-consent@0.12.0

## 0.11.0

### Patch Changes

- @be-partner-labs/payload-consent@0.11.0

## 0.10.1

### Patch Changes

- @be-partner-labs/payload-consent@0.10.1

## 0.10.0

### Patch Changes

- @be-partner-labs/payload-consent@0.10.0

## 0.9.0

### Patch Changes

- @be-partner-labs/payload-consent@0.9.0

## 0.8.0

### Minor Changes

- ea6814d: Payload plugin: the GA4 and Meta Pixel ids in their own global or in an existing one (optionally in a group), trimmed and validated on save with explained errors, and `getAnalyticsIds` to read them on the server without opening the global to the API; it never throws.
- 9a12e3d: React: `SiteTags` (`/react`) loads each tag once its category is accepted, never on a private URL, stops it when consent is revoked and turns it back on when accepted again; `ConsentSiteTags` (`/consent`) takes the consent from payload-consent. The loaders now turn a stopped tag back on when called again.

### Patch Changes

- @be-partner-labs/payload-consent@0.8.0

## 0.7.0

### Minor Changes

- a0fca4a: New package, browser entry: GA4 and Meta Pixel official snippets (the pixel without autoConfig), stopping them when consent is revoked, never loading on URLs with private parameters, one `track` dispatch for both tags that is a no-op for a tag that isn't loaded, and GA4's recommended non-ecommerce events with their Meta equivalent.
