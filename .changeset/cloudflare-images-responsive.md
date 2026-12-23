---
"@be-partner-labs/payload-cloudflare-images": minor
---

Responsive crops: `images.srcSet` and `images.attributes` (src, srcSet, width, height) keep the preset's ratio and focal point at each width of a short fixed list (`widths`), never above twice the preset or the original; `loaderFor` (`/next`) applies a preset's crop at every width `next/image` asks for. Videos in the media collection are left as they are.
