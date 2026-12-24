import type { SanitizedConfig } from 'payload'
import type { EntityLike, FieldLike } from './auditConfig.js'
import { isV4 } from './endpoints.js'
import { auditMcpV4, MCP_PLUGIN_SLUG, type McpActor, type McpPlugin } from './mcpV4.js'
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

/** What plugin-mcp exposes, compared with what the site declares. Same rules for 3.x and 4.x. */
export const compareExposed = (
  exposed: Map<string, Set<string>>,
  declared: Record<string, McpOperation[]>,
  message: (op: string, slug: string) => string,
): Finding[] => {
  const findings: Finding[] = []
  for (const [slug, ops] of exposed) {
    const want = new Set<string>(declared[slug] ?? [])
    for (const op of ops) {
      if (!want.has(op)) {
        findings.push({
          code: 'mcp-exposure',
          severity: op === 'delete' ? 'critical' : 'high',
          target: `mcp:${slug}.${op}`,
          message: message(op, slug),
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
  return findings
}

/** Custom tools run arbitrary code with the caller's user: each one needs a review. */
export const compareTools = (
  tools: Iterable<string>,
  declared: string[] = [],
  detail: (tool: string) => string = () => '',
): Finding[] => {
  const findings: Finding[] = []
  const found = new Map([...tools].map((name) => [toCamelCase(name), name]))
  const reviewed = new Map(declared.map((name) => [toCamelCase(name), name]))
  for (const [camel, tool] of found) {
    if (!reviewed.has(camel)) {
      findings.push({
        code: 'mcp-tool-unreviewed',
        severity: 'high',
        target: `mcp:tool ${tool}`,
        message: `A custom MCP tool runs its own code. Check that it goes through access control (overrideAccess: false with the key user) and list it in \`mcp.tools\`.${detail(tool)}`,
      })
    }
  }
  for (const [camel, name] of reviewed) {
    if (!found.has(camel)) {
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

/**
 * Compares what plugin-mcp 3.x may expose to API keys (read from its keys collection)
 * with what the site declares. What a given key really has is chosen in the admin
 * and lives in the database: this checks the ceiling.
 */
const auditMcpV3 = (
  keys: EntityLike,
  entities: EntityLike[],
  expected: NonNullable<AuditOptions['mcp']>,
): Finding[] => {
  const slugOf = new Map(entities.map((e) => [toCamelCase(e.slug), e.slug]))
  const groups = (keys.flattenedFields ?? []).filter(
    (f): f is FieldLike & { name: string } => f.type === 'group' && Boolean(f.name),
  )
  const exposed = new Map<string, Set<string>>()
  for (const group of groups) {
    if (group.name === TOOLS_GROUP) continue
    const ops = (group.flattenedFields ?? [])
      .map((f) => f.name ?? '')
      .filter((name) => OPERATIONS.has(name))
    if (ops.length > 0) exposed.set(slugOf.get(group.name) ?? group.name, new Set(ops))
  }
  const tools = (groups.find((g) => g.name === TOOLS_GROUP)?.flattenedFields ?? []).map(
    (f) => f.name ?? '',
  )
  return [
    ...compareExposed(
      exposed,
      expected.expose ?? {},
      (op, slug) =>
        `plugin-mcp lets API keys be granted "${op}" on "${slug}". Disable it in the plugin's collections option, or declare it in \`mcp.expose\`.`,
    ),
    ...compareTools(tools, expected.tools),
  ]
}

export const auditMcp = async (
  config: SanitizedConfig,
  expected: AuditOptions['mcp'] = {},
  actors: McpActor[] = [],
): Promise<Finding[]> => {
  const collections = config.collections as unknown as EntityLike[]
  const entities = [...collections, ...(config.globals as unknown as EntityLike[])]
  if (isV4(collections)) {
    const plugin = (config.plugins as unknown as McpPlugin[] | undefined)?.find(
      (p) => p.slug === MCP_PLUGIN_SLUG,
    )
    return plugin ? auditMcpV4(plugin, config, expected, actors) : []
  }
  const keys = collections.find((c) => c.slug === MCP_KEYS_SLUG)
  return keys ? auditMcpV3(keys, entities, expected) : []
}
