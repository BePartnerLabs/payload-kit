---
"@be-partner-labs/payload-site-texts": minor
---

New package: the site's fixed texts editable from /admin on top of its messages files, validated on save (braces, ICU variables, length), cached per locale with tag revalidation, and a tabs check for the site's CI. The global is closed to the API by default; the loader reads it on the server. The admin field is a tabbed editor (/ui) with the file's text as placeholder, search, "only changed" and inline errors, styled through CSS custom properties.
