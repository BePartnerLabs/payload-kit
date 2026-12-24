# @be-partner-labs/payload-security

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

### Patch Changes

- a6fbf77: `createSignedUrlEndpoint` returns a collection endpoint type (`Omit<Endpoint, 'root'>`), so it fits a collection's `endpoints` on Payload 3.97, which no longer accepts a root endpoint there.

## 0.7.0

No changes in this release.

## 0.6.0

### Patch Changes

- 884eea6: `anonymousReadCap` no longer caps the reads the server makes while answering an anonymous request. Payload fills relations with one `pagination: false` query per collection, so a response with more than `maxLimit` related documents left the rest as ids. The cap still applies to the request itself.

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

### Minor Changes

- e1a87be: New package: `anonymousReadCap` (caps depth and limit on anonymous REST/GraphQL reads), `createRateLimiter` and `getClientIp` for route handlers, and `createPathGate` to hide paths behind a login.
- 7086b96: `/public-uploads`: `createPublicUploads` (size and real-type checks, random keys in a private bucket, signed URLs, download), `createSignedUrlEndpoint` for the admin, `detectFileType` and `isFileLike`.
