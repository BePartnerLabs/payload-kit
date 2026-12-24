# @be-partner-labs/payload-proposals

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

### Minor Changes

- 0fe4192: Admin menu for proposals: `proposalsMenu` (core) and `getProposalsMenu` (`/next`) build the menu's data on the server, only for a verified session; `useProposalsMenu` (`/react`) is its headless state and `ProposalsMenu` (`/ui`) a neutral menu styled with `--proposals-*`.
