# @be-partner-labs/payload-cloudflare-images

## 0.9.0

### Minor Changes

- d786a1e: Payload plugin (`imagesPlugin`): the admin thumbnail of the listed upload collections is a Cloudflare crop around the focal point, and a collection that declares `imageSizes` fails at startup (Cloudflare makes the sizes). `createImages` takes `dev` to return the originals in local development. Renamed from `payload-images` before its first publish.
- 355d74b: New package: URLs for Cloudflare Image Transformations (width, height, fit, quality, format, dpr, gravity) in a stable order, the Payload focal point as the crop's gravity, named presets checked at startup (`createImages`), and a `next/image` loader (`/next`). Images of other origins, SVGs and `data:` URLs are left as they are.
