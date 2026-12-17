import type { EntityLike, FieldLike } from './auditConfig.js'
import type { AuditOptions, Finding, McpOperation } from './types.js'

/** The collection `@payloadcms/plugin-mcp` 3.x adds: its fields mirror what keys may be granted. */
export const MCP_KEYS_SLUG = 'payload-mcp-api-keys'
const TOOLS_GROUP = 'payload-mcp-tool'
const OPERATIONS = new Set<string>(['find', 'create', 'update', 'delete'])

/** Same as the plugin's own: field names are derived from slugs and tool names this way. */
export const toCamelCase = (value: string) =>
  value
    .replace(/[-_\s]+(.)?/g, (_, chr?: string) => (chr ? chr.toUpperCase() : ''))
    .replace(/^(.)/, (_, chr: string) => chr.toLowerCase())

/**
 * Compares what plugin-mcp may expose to API keys (read from its keys collection)
 * with what the site declares. What a given key really has is chosen in the admin
 * and lives in the database: this checks the ceiling.
 */
export const auditMcp = (
  collections: EntityLike[],
  globals: EntityLike[],
  expected: AuditOptions['mcp'] = {},
): Finding[] => {
  const keys = collections.find((c) => c.slug === MCP_KEYS_SLUG)
  if (!keys) return []

  const findings: Finding[] = []
  const slugOf = new Map([...collections, ...globals].map((e) => [toCamelCase(e.slug), e.slug]))
  const groups = (keys.flattenedFields ?? []).filter(
    (f): f is FieldLike & { name: string } => f.type === 'group' && Boolean(f.name),
  )

  // Operations per collection or global.
  const exposed = new Map<string, Set<string>>()
  for (const group of groups) {
    if (group.name === TOOLS_GROUP) continue
    const ops = (group.flattenedFields ?? [])
      .map((f) => f.name ?? '')
      .filter((name) => OPERATIONS.has(name))
    if (ops.length > 0) exposed.set(slugOf.get(group.name) ?? group.name, new Set(ops))
  }
  const declared = expected.expose ?? {}
  for (const [slug, ops] of exposed) {
    const want = new Set<McpOperation>(declared[slug] ?? [])
    for (const op of ops) {
      if (!want.has(op as McpOperation)) {
        findings.push({
          code: 'mcp-exposure',
          severity: op === 'delete' ? 'critical' : 'high',
          target: `mcp:${slug}.${op}`,
          message: `plugin-mcp lets API keys be granted "${op}" on "${slug}". Disable it in the plugin's collections option, or declare it in \`mcp.expose\`.`,
        })
      }
    }
  }
  for (const [slug, ops] of Object.entries(declared)) {
    for (const op of ops) {
      if (!exposed.get(slug)?.has(op)) {
        findings.push({
          code: 'expectation-stale',
          severity: 'low',
          target: `mcp:${slug}.${op}`,
          message: 'Declared in `mcp.expose` but plugin-mcp does not expose it.',
        })
      }
    }
  }

  // Custom tools run arbitrary code with the key's user: each one needs a review.
  const tools = new Set(
    (groups.find((g) => g.name === TOOLS_GROUP)?.flattenedFields ?? []).map((f) => f.name ?? ''),
  )
  const reviewed = new Map((expected.tools ?? []).map((name) => [toCamelCase(name), name]))
  for (const tool of tools) {
    if (!reviewed.has(tool)) {
      findings.push({
        code: 'mcp-tool-unreviewed',
        severity: 'high',
        target: `mcp:tool ${tool}`,
        message:
          'A custom MCP tool runs its own code. Check that it goes through access control (overrideAccess: false with the key user) and list it in `mcp.tools`.',
      })
    }
  }
  for (const [camel, name] of reviewed) {
    if (!tools.has(camel)) {
      findings.push({
        code: 'expectation-stale',
        severity: 'low',
        target: `mcp:tool ${name}`,
        message: 'Listed in `mcp.tools` but plugin-mcp has no such tool.',
      })
    }
  }

  return findings
}
