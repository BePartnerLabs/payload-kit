---
"@be-partner-labs/payload-security": patch
---

`anonymousReadCap` no longer caps the reads the server makes while answering an anonymous request. Payload fills relations with one `pagination: false` query per collection, so a response with more than `maxLimit` related documents left the rest as ids. The cap still applies to the request itself.
