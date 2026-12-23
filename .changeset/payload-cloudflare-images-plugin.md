---
"@be-partner-labs/payload-cloudflare-images": minor
---

Payload plugin (`imagesPlugin`): the admin thumbnail of the listed upload collections is a Cloudflare crop around the focal point, and a collection that declares `imageSizes` fails at startup (Cloudflare makes the sizes). `createImages` takes `dev` to return the originals in local development. Renamed from `payload-images` before its first publish.
