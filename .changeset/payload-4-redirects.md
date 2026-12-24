---
"@be-partner-labs/payload-redirects": patch
---

The redirects table is read with an explicit `overrideAccess: true`, so in Payload 4 it stays complete. Only who may enter the admin panel can read the versions of a redirect: in Payload 4 they are kept by default and were public. `overrides.access` still wins.
