---
"@be-partner-labs/payload-audit": patch
---

Access functions that only read `req.payload.config` or `req.payload.collections` no longer need the `payload` option. This includes the admins-only default of the other packages since 0.13.0, which was reported as `access-error` for a persona with a session.
