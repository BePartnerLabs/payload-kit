import type { SanitizedConfig } from 'payload'
import { anonymousReq, configPayload, type Evaluation, evaluate, RANK } from './access.js'
import { customEndpoints } from './endpoints.js'
import { auditMcp } from './mcp.js'
import type {
  AccessLevel,
  AuditOptions,
  Finding,
  Operation,
  PublicAccess,
  Severity,
} from './types.js'

/** Field names that must never reach an anonymous reader (matched case-insensitively). */
export const DEFAULT_SENSITIVE_FIELDS = [
  'email',
  'password',
  'hash',
  'salt',
  'apiKey',
  'token',
  'accessToken',
  'refreshToken',
  'resetPasswordToken',
  '_verificationToken',
  'secret',
]

type FieldAccessLike = { read?: unknown; create?: unknown; update?: unknown }

export type FieldLike = {
  name?: string
  type?: string
  hidden?: boolean
  access?: FieldAccessLike
  flattenedFields?: FieldLike[]
  blocks?: { flattenedFields?: FieldLike[] }[]
}

export type EntityLike = {
  slug: string
  auth?: unknown
  versions?: unknown
  access?: Partial<Record<Operation, unknown>>
  flattenedFields?: FieldLike[]
}

type Actor = {
  /** `''` for the anonymous visitor, the persona name otherwise. */
  name: string
  req: Record<string, unknown>
  /** What it may do: `public`, plus the persona's own `allowed`. */
  allowed: Record<string, PublicAccess>
  /** Only what the persona declares itself, to report stale declarations once. */
  own: Record<string, PublicAccess>
}

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 }

const widest = (a?: 'filtered' | 'open', b?: 'filtered' | 'open') =>
  RANK[a ?? 'closed'] >= RANK[b ?? 'closed'] ? a : b

const merge = (base: Record<string, PublicAccess>, extra: Record<string, PublicAccess> = {}) => {
  const out: Record<string, PublicAccess> = { ...base }
  for (const [slug, access] of Object.entries(extra)) {
    const merged: PublicAccess = { ...base[slug] }
    for (const [op, level] of Object.entries(access) as [Operation, 'filtered' | 'open'][]) {
      merged[op] = widest(merged[op], level)
    }
    out[slug] = merged
  }
  return out
}

/**
 * Audits a Payload config as an anonymous visitor (and any declared persona)
 * would meet it, without a database or network: access functions are called
 * directly. Meant for a test in the site's CI; an empty result means nothing to fix.
 */
export const auditConfig = async (
  config: SanitizedConfig | Promise<SanitizedConfig>,
  options: AuditOptions = {},
): Promise<Finding[]> => {
  const resolved = await config
  const findings: Finding[] = []
  const declared = options.public ?? {}
  const sensitive = new Set(
    [...DEFAULT_SENSITIVE_FIELDS, ...(options.sensitiveFields ?? [])].map((n) => n.toLowerCase()),
  )
  const privileged = new Set((options.privilegedFields ?? ['roles']).map((n) => n.toLowerCase()))
  const allowedFields = new Set(options.allowFields ?? [])
  const seen = new Set<string>()
  // What the anonymous visitor got, so a persona is not reported again for the same hole.
  const anonymousLevels = new Map<string, AccessLevel>()
  const anonymousWrites = new Set<string>()

  const payload = options.payload ?? configPayload(resolved)
  const actors: Actor[] = [
    { name: '', req: anonymousReq(payload), allowed: declared, own: declared },
    ...Object.entries(options.personas ?? {}).map(([name, persona]) => ({
      name,
      req: anonymousReq(payload, persona),
      allowed: merge(declared, persona.allowed),
      own: persona.allowed ?? {},
    })),
  ]

  const reportError = (target: string, result: Evaluation): result is { error: string } => {
    if (!('error' in result)) return false
    findings.push({
      code: 'access-error',
      severity: 'high',
      target,
      message: `The access function threw: ${result.error}.`,
    })
    return true
  }

  const auditEntity = async (entity: EntityLike, operations: Operation[], actor: Actor) => {
    seen.add(entity.slug)
    const who = actor.name ? `Persona "${actor.name}"` : 'An anonymous visitor'
    const where = actor.name ? `personas.${actor.name}.allowed` : 'public'
    const prefix = actor.name ? `${actor.name}:` : ''
    let readable = false
    const writable: ('create' | 'update')[] = []

    for (const op of operations) {
      const target = `${prefix}${entity.slug}.${op}`
      const result: Evaluation =
        op === 'readVersions' && !entity.versions
          ? { level: 'closed' }
          : await evaluate(entity.access?.[op], { req: actor.req })
      if (reportError(target, result)) continue
      const want = actor.allowed[entity.slug]?.[op] ?? 'closed'
      const anonymous = anonymousLevels.get(`${entity.slug}.${op}`)
      if (!actor.name) anonymousLevels.set(`${entity.slug}.${op}`, result.level)
      if (result.level !== 'closed') {
        if (op === 'read' || op === 'readVersions') readable = true
        if (op === 'create' || op === 'update') writable.push(op)
      }

      if (RANK[result.level] > RANK[want]) {
        if (anonymous && RANK[anonymous] >= RANK[result.level]) continue
        findings.push({
          code: actor.name ? 'persona-access' : 'public-access',
          severity: (op === 'read' || op === 'readVersions') && !entity.auth ? 'high' : 'critical',
          target,
          message: `${who} gets "${result.level}" ${op} access; declared "${want}". Close it, or declare it in \`${where}\` if it is on purpose.`,
        })
      } else {
        const ownWant = actor.own[entity.slug]?.[op]
        if (ownWant && RANK[result.level] < RANK[ownWant]) {
          findings.push({
            code: 'expectation-stale',
            severity: 'low',
            target,
            message: `Declared "${ownWant}" but ${who.toLowerCase()} gets "${result.level}": update \`${where}\`.`,
          })
        }
      }
    }

    // A persona may read its own data; sensitive fields are an anonymous concern.
    if (readable && !actor.name)
      await auditReadFields(entity.slug, entity.flattenedFields ?? [], '', actor)
    for (const op of writable) {
      await auditWriteFields(entity.slug, entity.flattenedFields ?? [], '', actor, op)
    }
  }

  const fieldPath = (field: FieldLike, prefix: string) =>
    field.name ? `${prefix}${field.name}` : prefix.replace(/\.$/, '')

  const children = (field: FieldLike) => [
    ...(field.flattenedFields ?? []),
    ...(field.blocks ?? []).flatMap((block) => block.flattenedFields ?? []),
  ]

  const auditReadFields = async (
    slug: string,
    fields: FieldLike[],
    prefix: string,
    actor: Actor,
  ) => {
    for (const field of fields) {
      if (field.hidden) continue
      const path = fieldPath(field, prefix)
      if (field.access?.read) {
        const result = await evaluate(field.access.read, { req: actor.req, siblingData: {} })
        if (reportError(`${slug}.${path}`, result) || result.level === 'closed') continue
      }

      if (
        field.name &&
        sensitive.has(field.name.toLowerCase()) &&
        !allowedFields.has(`${slug}.${path}`)
      ) {
        findings.push({
          code: 'sensitive-field-readable',
          severity: 'critical',
          target: `${slug}.${path}`,
          message:
            'A sensitive field is readable without a session. Add field-level access.read (or hidden: true), or list it in `allowFields` if it is public on purpose.',
        })
      }

      await auditReadFields(slug, children(field), field.name ? `${path}.` : prefix, actor)
    }
  }

  const auditWriteFields = async (
    slug: string,
    fields: FieldLike[],
    prefix: string,
    actor: Actor,
    op: 'create' | 'update',
  ) => {
    for (const field of fields) {
      const path = fieldPath(field, prefix)
      const key = `${slug}.${op}.${path}`
      const target = `${actor.name ? `${actor.name}:` : ''}${key}`
      if (field.access?.[op]) {
        const result = await evaluate(field.access[op], {
          req: actor.req,
          data: {},
          siblingData: {},
          operation: op,
        })
        if (reportError(target, result) || result.level === 'closed') continue
      }

      if (field.name && privileged.has(field.name.toLowerCase()) && !anonymousWrites.has(key)) {
        if (!actor.name) anonymousWrites.add(key)
        findings.push({
          code: 'privileged-field-writable',
          severity: 'critical',
          target,
          message: `${actor.name ? `Persona "${actor.name}"` : 'An anonymous visitor'} can ${op} this document and set this field: anyone could grant themselves privileges. Add field-level access.${op} restricted to admins.`,
        })
      }

      await auditWriteFields(slug, children(field), field.name ? `${path}.` : prefix, actor, op)
    }
  }

  for (const actor of actors) {
    for (const collection of resolved.collections as unknown as EntityLike[]) {
      await auditEntity(collection, ['read', 'readVersions', 'create', 'update', 'delete'], actor)
    }
    for (const global of resolved.globals as unknown as EntityLike[]) {
      await auditEntity(global, ['read', 'readVersions', 'update'], actor)
    }
  }

  const declaredSlugs = new Set([
    ...Object.keys(declared),
    ...Object.values(options.personas ?? {}).flatMap((p) => Object.keys(p.allowed ?? {})),
  ])
  for (const slug of declaredSlugs) {
    if (!seen.has(slug)) {
      findings.push({
        code: 'expectation-stale',
        severity: 'low',
        target: slug,
        message: 'Declared but there is no collection or global with this slug.',
      })
    }
  }

  findings.push(
    ...(await auditMcp(
      resolved,
      options.mcp,
      actors.map(({ name, req }) => ({
        name,
        req,
        mcp: Boolean(name ? options.personas?.[name]?.mcp : options.mcp?.anonymous),
      })),
    )),
  )

  // Custom endpoints: never called (they may have side effects), only inventoried.
  const reviewed = options.reviewedEndpoints ?? {}
  const endpoints = customEndpoints(resolved as unknown as Parameters<typeof customEndpoints>[0])
  for (const endpoint of endpoints) {
    if (!(endpoint in reviewed)) {
      findings.push({
        code: 'endpoint-unreviewed',
        severity: 'high',
        target: endpoint,
        message:
          'Payload does not authenticate custom endpoints. Check that the handler verifies req.user (or is public on purpose) and add it to `reviewedEndpoints`.',
      })
    }
  }
  for (const endpoint of Object.keys(reviewed)) {
    if (!endpoints.includes(endpoint)) {
      findings.push({
        code: 'endpoint-review-stale',
        severity: 'low',
        target: endpoint,
        message: 'Listed in `reviewedEndpoints` but the endpoint no longer exists.',
      })
    }
  }

  findings.push(...auditGlobalSettings(resolved, options.allow ?? {}))

  return findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
}

type SettingsLike = {
  graphQL?: {
    disable?: boolean
    disableIntrospectionInProduction?: boolean
    disablePlaygroundInProduction?: boolean
  }
  cors?: unknown
  csrf?: unknown
}

const hasWildcard = (cors: unknown): boolean => {
  if (cors === '*') return true
  if (Array.isArray(cors)) return cors.includes('*')
  if (cors && typeof cors === 'object' && 'origins' in cors) return hasWildcard(cors.origins)
  return false
}

const auditGlobalSettings = (
  config: SanitizedConfig,
  allow: NonNullable<AuditOptions['allow']>,
): Finding[] => {
  const settings = config as unknown as SettingsLike
  const findings: Finding[] = []
  const graphQL = settings.graphQL ?? {}

  if (!graphQL.disable) {
    if (!allow.graphQL) {
      findings.push({
        code: 'graphql-enabled',
        severity: 'medium',
        target: 'config.graphQL',
        message:
          'GraphQL is on: a second API to keep locked. If the site does not use it, set graphQL.disable: true; otherwise set allow.graphQL.',
      })
    }
    if (graphQL.disableIntrospectionInProduction === false) {
      findings.push({
        code: 'graphql-introspection',
        severity: 'medium',
        target: 'config.graphQL',
        message: 'Introspection is on in production: it hands out the whole schema.',
      })
    }
    if (graphQL.disablePlaygroundInProduction === false) {
      findings.push({
        code: 'graphql-playground',
        severity: 'medium',
        target: 'config.graphQL',
        message: 'The GraphQL playground is served in production.',
      })
    }
  }

  if (hasWildcard(settings.cors)) {
    findings.push({
      code: 'cors-wildcard',
      severity: 'high',
      target: 'config.cors',
      message: 'CORS allows any origin. List the site origins instead of "*".',
    })
  }

  if (Array.isArray(settings.csrf) && settings.csrf.length === 0 && !allow.emptyCsrf) {
    findings.push({
      code: 'csrf-empty',
      severity: 'medium',
      target: 'config.csrf',
      message:
        'The CSRF allow-list is empty, so the auth cookie is accepted from any origin. Set serverURL or csrf.',
    })
  }

  return findings
}
