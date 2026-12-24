import type { SanitizedConfig } from 'payload'
import { evaluate } from './access.js'
import type { EntityLike } from './auditConfig.js'
import { compareExposed, compareTools } from './mcp.js'
import type { AuditOptions, Finding } from './types.js'

export const MCP_PLUGIN_SLUG = '@payloadcms/plugin-mcp'

/** Built-in tools of plugin-mcp 4.0.0-beta.15, by the operation they need. */
const BUILTIN: Record<string, 'find' | 'create' | 'update' | 'delete' | 'none'> = {
  count: 'find',
  countVersions: 'find',
  find: 'find',
  findDistinct: 'find',
  findVersionByID: 'find',
  findVersions: 'find',
  create: 'create',
  duplicate: 'create',
  update: 'update',
  restoreVersion: 'update',
  delete: 'delete',
  getCollectionSchema: 'none',
  getUploadInstructions: 'none',
  countGlobalVersions: 'find',
  findGlobalVersionByID: 'find',
  findGlobalVersions: 'find',
  restoreGlobalVersion: 'update',
  getGlobalSchema: 'none',
}

type McpItem = {
  type?: string
  configKey?: string
  collectionSlug?: string
  globalSlug?: string
} & Partial<Record<'tool' | 'prompt' | 'resource', { access?: unknown }>>

type McpSettings = {
  disabled?: boolean
  access?: unknown
  oauth?: unknown
  overrideGetAuthorizedMCP?: unknown
  items?: unknown
}

/** The plugin as it stays in `config.plugins`: it keeps its resolved config on itself. */
export type McpPlugin = { slug?: string; options?: McpSettings; sanitizedOptions?: McpSettings }

export type McpActor = {
  /** `''` for the anonymous visitor, the persona name otherwise. */
  name: string
  req: Record<string, unknown>
  /** Whether it may use MCP on purpose. */
  mcp: boolean
}

const slugOf = (item: McpItem) => item.collectionSlug ?? item.globalSlug

/** The name to declare in `mcp.tools`, or nothing for a built-in tool. */
const customName = (item: McpItem): string | undefined => {
  const key = item.configKey ?? ''
  if (item.type === 'prompt' || item.type === 'resource') return `${item.type}:${key}`
  const slug = slugOf(item)
  if (!slug) return key === 'getConfigInfo' ? undefined : key
  return Object.hasOwn(BUILTIN, key) ? undefined : `${slug}.${key}`
}

/** What Payload hands MCP access functions as `permissions`, without the field level. */
const permissionsOf = async (config: SanitizedConfig, req: Record<string, unknown>) => {
  const resolve = async (entities: EntityLike[]) => {
    const out: Record<string, Record<string, unknown>> = {}
    for (const entity of entities) {
      const granted: Record<string, unknown> = {}
      for (const [op, fn] of Object.entries(entity.access ?? {})) {
        if (op === 'admin' || (op === 'readVersions' && !entity.versions)) continue
        // One that throws is already reported by the audit of the collection.
        const result = await evaluate(fn, { req, slug: entity.slug })
        if ('error' in result || result.level === 'closed') continue
        granted[op] = result.level === 'open' ? true : { permission: true, where: {} }
      }
      out[entity.slug] = granted
    }
    return out
  }
  const collections = config.collections as unknown as EntityLike[]
  const userSlug = (req.user as { collection?: string } | null)?.collection
  const admin = collections.find((c) => c.slug === userSlug && c.slug === config.admin?.user)
  const canAccessAdmin = admin
    ? await evaluate((admin.access as { admin?: unknown })?.admin, { req, slug: admin.slug })
    : { level: 'closed' }
  return {
    canAccessAdmin: 'level' in canAccessAdmin && canAccessAdmin.level !== 'closed',
    collections: await resolve(collections),
    globals: await resolve(config.globals as unknown as EntityLike[]),
  }
}

/**
 * On Payload 4 plugin-mcp has no keys of its own: any session gets in, unless the plugin's
 * `access` says otherwise, and each tool decides with its own `access`. Those functions are
 * called here for every actor; handlers never are.
 */
export const auditMcpV4 = async (
  plugin: McpPlugin,
  config: SanitizedConfig,
  expected: NonNullable<AuditOptions['mcp']>,
  actors: McpActor[],
): Promise<Finding[]> => {
  const settings = plugin.sanitizedOptions
  if ((settings ?? plugin.options)?.disabled) return []
  if (!Array.isArray(settings?.items)) {
    return [
      {
        code: 'mcp-unreadable',
        severity: 'high',
        target: 'mcp',
        message:
          'plugin-mcp is installed but its config could not be read, so MCP was not reviewed: this version of the plugin may have changed. Review by hand who can use it and with which tools.',
      },
    ]
  }

  const items = settings.items as McpItem[]
  const findings: Finding[] = []
  const reachedBy = new Map<string, string[]>()

  if (settings.overrideGetAuthorizedMCP) {
    // It replaces every check below, and running it could have side effects.
    if (!expected.customAuth) {
      findings.push({
        code: 'mcp-unreadable',
        severity: 'high',
        target: 'mcp:overrideGetAuthorizedMCP',
        message:
          'The site replaces how plugin-mcp authorizes requests, so who can use it was not reviewed. Review that function and set `mcp.customAuth`.',
      })
    }
  } else {
    let anonymousCount = 0
    for (const actor of actors) {
      const prefix = actor.name ? `${actor.name}:` : ''
      const reached = await reach(settings, items, config, actor, prefix, findings)
      if (!actor.name) anonymousCount = reached.length
      for (const item of reached) {
        const name = customName(item)
        if (name) reachedBy.set(name, [...(reachedBy.get(name) ?? []), actor.name || 'anonymous'])
      }
      if (reached.length > 0 && !actor.mcp) {
        // Same hole as the anonymous visitor's, already reported or declared.
        if (actor.name && reached.length <= anonymousCount) continue
        const own = reached.map(customName).filter(Boolean)
        findings.push({
          code: 'mcp-access',
          severity: actor.name ? 'high' : 'critical',
          target: `${prefix}mcp`,
          message: `${actor.name ? `Persona "${actor.name}"` : 'An anonymous visitor'} can use MCP: ${reached.length - own.length} built-in tools${own.length > 0 ? ` and ${own.join(', ')}` : ''}. Close it with the plugin's \`access\`, or declare it in \`${actor.name ? `personas.${actor.name}.mcp` : 'mcp.anonymous'}\`.`,
        })
      } else if (reached.length === 0 && actor.mcp) {
        findings.push({
          code: 'expectation-stale',
          severity: 'low',
          target: `${prefix}mcp`,
          message: 'Declared to use MCP but it cannot use any tool.',
        })
      }
    }
  }

  // Every collection has every tool by default, so the ceiling is only checked when declared.
  if (expected.expose) {
    const exposed = new Map<string, Set<string>>()
    for (const item of items) {
      const slug = slugOf(item)
      const op = BUILTIN[item.configKey ?? '']
      if (!slug || !op || op === 'none') continue
      exposed.set(slug, (exposed.get(slug) ?? new Set()).add(op))
    }
    findings.push(
      ...compareExposed(
        exposed,
        expected.expose,
        (op, slug) =>
          `plugin-mcp has tools for "${op}" on "${slug}". Turn them off in the plugin's collections option, or declare it in \`mcp.expose\`.`,
      ),
    )
  }

  const custom = items.map(customName).filter((name) => name !== undefined)
  findings.push(
    ...compareTools(custom, expected.tools, (tool) => {
      const who = reachedBy.get(tool)
      return who ? ` Can be used by: ${who.join(', ')}.` : ''
    }),
  )
  return findings
}

/** The items an actor could use, as the plugin resolves them on each request. */
const reach = async (
  settings: McpSettings,
  items: McpItem[],
  config: SanitizedConfig,
  actor: McpActor,
  prefix: string,
  findings: Finding[],
): Promise<McpItem[]> => {
  const { req } = actor
  // With OAuth, on by default, a request without a user only gets the sign-in challenge.
  if (settings.oauth && !req.user) return []

  const permissions = await permissionsOf(config, req)
  const passes = async (fn: unknown, target: string, slug?: string) => {
    if (!fn) return true
    const result = await evaluate(fn, { req, permissions, ...(slug ? { slug } : {}) })
    if ('level' in result) return result.level !== 'closed'
    findings.push({
      code: 'access-error',
      severity: 'high',
      target: `${prefix}${target}`,
      message: `The access function threw: ${result.error}.`,
    })
    return false
  }

  if (!(await passes(settings.access, 'mcp.access'))) return []
  const reached: McpItem[] = []
  for (const item of items) {
    const slug = slugOf(item)
    const { access } = item.tool ?? item.prompt ?? item.resource ?? {}
    const target = customName(item) ?? (slug ? `${slug}.${item.configKey}` : item.configKey)
    if (await passes(access, `mcp:tool ${target}`, slug)) reached.push(item)
  }
  return reached
}
