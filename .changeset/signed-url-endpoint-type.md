---
"@be-partner-labs/payload-security": patch
---

`createSignedUrlEndpoint` returns a collection endpoint type (`Omit<Endpoint, 'root'>`), so it fits a collection's `endpoints` on Payload 3.97, which no longer accepts a root endpoint there.
