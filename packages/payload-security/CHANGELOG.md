# @be-partner-labs/payload-security

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

### Minor Changes

- e1a87be: New package: `anonymousReadCap` (caps depth and limit on anonymous REST/GraphQL reads), `createRateLimiter` and `getClientIp` for route handlers, and `createPathGate` to hide paths behind a login.
- 7086b96: `/public-uploads`: `createPublicUploads` (size and real-type checks, random keys in a private bucket, signed URLs, download), `createSignedUrlEndpoint` for the admin, `detectFileType` and `isFileLike`.
