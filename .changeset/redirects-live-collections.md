---
"@be-partner-labs/payload-redirects": minor
---

`livePages` in `getRedirectEntries` also takes a list, so a redirect cannot hide a published page of any of those collections. Each one has its own `pathOf`, `select` and `locales`. Passing a single collection works as before.
