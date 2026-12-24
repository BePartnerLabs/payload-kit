# @be-partner-labs/payload-site-texts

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

- 60e9f9d: New package: the site's fixed texts editable from /admin on top of its messages files, validated on save (braces, ICU variables, length), cached per locale with tag revalidation, and a tabs check for the site's CI. The global is closed to the API by default; the loader reads it on the server. The admin field is a tabbed editor (/ui) with the file's text as placeholder, search, "only changed" and inline errors, styled through CSS custom properties.
