---
"@be-partner-labs/payload-analytics": minor
---

React: `SiteTags` (`/react`) loads each tag once its category is accepted, never on a private URL, stops it when consent is revoked and turns it back on when accepted again; `ConsentSiteTags` (`/consent`) takes the consent from payload-consent. The loaders now turn a stopped tag back on when called again.
