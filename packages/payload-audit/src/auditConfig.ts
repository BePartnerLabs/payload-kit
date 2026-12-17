import type { SanitizedConfig } from 'payload'
import { anonymousReq, type Evaluation, evaluate, RANK } from './access.js'
import { customEndpoints } from './endpoints.js'
import type { AuditOptions, Finding, Operation, Severity } from './types.js'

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

type FieldLike = {
  name?: string
  type?: string
  hidden?: boolean
  access?: { read?: unknown }
  flattenedFields?: FieldLike[]
  blocks?: { flattenedFields?: FieldLike[] }[]
}

type EntityLike = {
  slug: string
  auth?: unknown
  access?: Partial<Record<Operation, unknown>>
  flattenedFields?: FieldLike[]
}

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 }

/**
 * Audits a Payload config as an anonymous visitor would meet it, without a
 * database or network: access functions are called directly. Meant for a test in
 * the site's CI; an empty result means nothing to fix.
 */
export const auditConfig = async (
  config: SanitizedConfig | Promise<SanitizedConfig>,
  options: AuditOptions = {},
): Promise<Finding[]> => {
  const resolved = await config
  const findings: Finding[] = []
  const req = anonymousReq(options.payload)
  const declared = options.public ?? {}
  const sensitive = new Set(
    [...DEFAULT_SENSITIVE_FIELDS, ...(options.sensitiveFields ?? [])].map((n) => n.toLowerCase()),
  )
  const allowedFields = new Set(options.allowFields ?? [])
  const seen = new Set<string>()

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

  const auditEntity = async (entity: EntityLike, operations: Operation[]) => {
    seen.add(entity.slug)
    const expected = declared[entity.slug] ?? {}
    let readable = false

    for (const op of operations) {
      const target = `${entity.slug}.${op}`
      const result = await evaluate(entity.access?.[op], { req })
      if (reportError(target, result)) continue
      const want = expected[op] ?? 'closed'
      if (op === 'read' && result.level !== 'closed') readable = true

      if (RANK[result.level] > RANK[want]) {
        findings.push({
          code: 'public-access',
          severity: op === 'read' && !entity.auth ? 'high' : 'critical',
          target,
          message: `An anonymous visitor gets "${result.level}" ${op} access; declared "${want}". Close it, or declare it in \`public\` if it is on purpose.`,
        })
      } else if (RANK[result.level] < RANK[want]) {
        findings.push({
          code: 'expectation-stale',
          severity: 'low',
          target,
          message: `Declared "${want}" but an anonymous visitor gets "${result.level}": update \`public\`.`,
        })
      }
    }

    if (readable) await auditFields(entity.slug, entity.flattenedFields ?? [], '')
  }

  const auditFields = async (slug: string, fields: FieldLike[], prefix: string) => {
    for (const field of fields) {
      if (field.hidden) continue
      const path = field.name ? `${prefix}${field.name}` : prefix.replace(/\.$/, '')
      let open = true
      if (field.access?.read) {
        const result = await evaluate(field.access.read, { req, siblingData: {} })
        if (reportError(`${slug}.${path}`, result)) continue
        open = result.level !== 'closed'
      }
      if (!open) continue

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

      const nested = field.name ? `${path}.` : prefix
      if (field.flattenedFields) await auditFields(slug, field.flattenedFields, nested)
      for (const block of field.blocks ?? []) {
        await auditFields(slug, block.flattenedFields ?? [], nested)
      }
    }
  }

  for (const collection of resolved.collections as unknown as EntityLike[]) {
    await auditEntity(collection, ['read', 'create', 'update', 'delete'])
  }
  for (const global of resolved.globals as unknown as EntityLike[]) {
    await auditEntity(global, ['read', 'update'])
  }

  for (const slug of Object.keys(declared)) {
    if (!seen.has(slug)) {
      findings.push({
        code: 'expectation-stale',
        severity: 'low',
        target: slug,
        message: 'Declared in `public` but there is no collection or global with this slug.',
      })
    }
  }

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
