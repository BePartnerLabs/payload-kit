---
"@be-partner-labs/payload-audit": minor
---

`auditConfig` audits personas besides the anonymous visitor (a logged-in customer, a guest with a cart secret in the query, an MCP API key), each starting from `public` plus its own `allowed`. New findings: `persona-access`, `privileged-field-writable` (`roles` by default, configurable with `privilegedFields`) wherever the visitor or a persona can create or update, and `mcp-exposure` / `mcp-tool-unreviewed` against `@payloadcms/plugin-mcp` 3.x's API key collection (`mcp` option).
