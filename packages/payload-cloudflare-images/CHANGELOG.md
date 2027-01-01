# @be-partner-labs/payload-cloudflare-images

## 0.18.0

No changes in this release.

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

### Patch Changes

- 3336a02: The `next/image` loaders round each width up to a short list (`widths`, default 320, 640, 960, 1280, 1920): Next's 16 default widths cost at most 5 unique transformations per image instead of about 15. New `snapWidth` and `images.snap`.

## 0.10.0

### Minor Changes

- 347f1e9: Responsive crops: `images.srcSet` and `images.attributes` (src, srcSet, width, height) keep the preset's ratio and focal point at each width of a short fixed list (`widths`), never above twice the preset or the original; `loaderFor` (`/next`) applies a preset's crop at every width `next/image` asks for. Videos in the media collection are left as they are.

## 0.9.0

### Minor Changes

- d786a1e: Payload plugin (`imagesPlugin`): the admin thumbnail of the listed upload collections is a Cloudflare crop around the focal point, and a collection that declares `imageSizes` fails at startup (Cloudflare makes the sizes). `createImages` takes `dev` to return the originals in local development. Renamed from `payload-images` before its first publish.
- 355d74b: New package: URLs for Cloudflare Image Transformations (width, height, fit, quality, format, dpr, gravity) in a stable order, the Payload focal point as the crop's gravity, named presets checked at startup (`createImages`), and a `next/image` loader (`/next`). Images of other origins, SVGs and `data:` URLs are left as they are.
