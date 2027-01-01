# @be-partner-labs/payload-analytics

## 0.18.0

### Patch Changes

- Updated dependencies [fa0317e]
  - @be-partner-labs/payload-consent@0.18.0

## 0.17.1

### Patch Changes

- @be-partner-labs/payload-consent@0.17.1

## 0.17.0

### Patch Changes

- @be-partner-labs/payload-consent@0.17.0

## 0.16.1

### Patch Changes

- @be-partner-labs/payload-consent@0.16.1

## 0.16.0

### Patch Changes

- @be-partner-labs/payload-consent@0.16.0

## 0.15.0

### Minor Changes

- a817bd1: Accepts Payload 4 (`4.0.0-beta.15`) as well as 3. Experimental while Payload 4 is in beta: pin its exact version.

### Patch Changes

- Updated dependencies [a817bd1]
- Updated dependencies [a817bd1]
  - @be-partner-labs/payload-consent@0.15.0

## 0.14.0

### Patch Changes

- @be-partner-labs/payload-consent@0.14.0

## 0.13.0

### Minor Changes

- 4a91554: By default only who may enter the admin panel can read or edit the plugin's own global, not any logged-in user. The `access` option still wins. With `global` nothing changes: the site's global keeps its own access.

### Patch Changes

- Updated dependencies [4a91554]
  - @be-partner-labs/payload-consent@0.13.0

## 0.12.2

### Patch Changes

- 51e70f4: The package now ships its `src`, so the published sourcemaps resolve.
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
