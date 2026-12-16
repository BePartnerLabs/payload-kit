---
"@be-partner-labs/payload-audit": minor
---

New package: `auditConfig(config, options)` audits a Payload config as an anonymous visitor in the site's CI, with no database or network. Reports undeclared public access (read, create, update, delete), sensitive fields readable without a session, access functions that throw, custom endpoints nobody reviewed, and GraphQL, CORS and CSRF settings. `formatFindings` prints one line per finding.
