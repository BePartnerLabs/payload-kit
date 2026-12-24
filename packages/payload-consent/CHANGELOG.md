# @be-partner-labs/payload-consent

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

### Minor Changes

- d4d8258: Consent banner: a headless ConsentProvider and useConsent (/react) and a neutral ConsentBanner and ConsentPreferencesButton (/ui) with every text from props, reject as easy as accept, categories off by default and styles through CSS custom properties.
- 57fd0c4: New package: cookie consent with configurable categories and a policy version that asks again when it changes, a proof-of-consent log without personal data written only through a bounded, rate-limitable endpoint, and a server read for gating analytics.
