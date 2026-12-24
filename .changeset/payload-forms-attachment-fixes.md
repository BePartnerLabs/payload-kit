---
"@be-partner-labs/payload-forms": patch
"@be-partner-labs/payload-analytics": patch
"@be-partner-labs/payload-audit": patch
"@be-partner-labs/payload-cloudflare-images": patch
"@be-partner-labs/payload-consent": patch
"@be-partner-labs/payload-hello": patch
"@be-partner-labs/payload-proposals": patch
"@be-partner-labs/payload-redirects": patch
"@be-partner-labs/payload-security": patch
"@be-partner-labs/payload-seo": patch
"@be-partner-labs/payload-site-texts": patch
---

payload-forms: an optional upload left empty (`undefined`, `null`, `''`) is dropped instead of refused as `unknownField`; a file Payload refuses (a malformed PDF) is a 400 `fileType` on that field, not a 503; stored files get a random prefix so two phones' `image.jpg` don't collide; `progress` is cleared after a failed upload; `DEFAULT_ATTACHMENT_TYPES` is a plain `string[]`. All packages now ship their `src`, so the published sourcemaps resolve.
