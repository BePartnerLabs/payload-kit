---
"@be-partner-labs/payload-cloudflare-images": patch
---

The `next/image` loaders round each width up to a short list (`widths`, default 320, 640, 960, 1280, 1920): Next's 16 default widths cost at most 5 unique transformations per image instead of about 15. New `snapWidth` and `images.snap`.
