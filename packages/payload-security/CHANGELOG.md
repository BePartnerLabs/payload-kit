# @be-partner-labs/payload-security

## 0.18.0

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.1

### Patch Changes

- d480247: `getClientIp` acepta el `req` de Payload sin forzar el tipo: solo necesita `headers`.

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
