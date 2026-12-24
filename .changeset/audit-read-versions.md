---
"@be-partner-labs/payload-audit": minor
---

Audits `readVersions` on every collection and global with versions. Without `access.readVersions`, Payload lets anyone with a session read the versions, unpublished drafts included: the audit now reports it for a persona with a session. A site with this hole will see its audit fail after updating: set `access.readVersions`, or declare it in the persona's `allowed` if it is on purpose.
