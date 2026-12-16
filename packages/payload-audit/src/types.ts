import type { Payload } from 'payload'

/** What an anonymous visitor gets from an access function. */
export type AccessLevel = 'closed' | 'filtered' | 'open'

export type Operation = 'read' | 'create' | 'update' | 'delete'

/** Public access a site declares on purpose, per collection or global slug. */
export type PublicAccess = Partial<Record<Operation, 'filtered' | 'open'>>

export type Severity = 'critical' | 'high' | 'medium' | 'low'

export type FindingCode =
  | 'public-access'
  | 'expectation-stale'
  | 'sensitive-field-readable'
  | 'access-error'
  | 'endpoint-unreviewed'
  | 'endpoint-review-stale'
  | 'graphql-enabled'
  | 'graphql-introspection'
  | 'graphql-playground'
  | 'cors-wildcard'
  | 'csrf-empty'

export type Finding = {
  code: FindingCode
  severity: Severity
  /** What it is about: `pages.read`, `users.email`, `submissions:GET /:id/file-url`, `config.cors`. */
  target: string
  message: string
}

export type AuditOptions = {
  /**
   * What anonymous visitors may do on purpose. Anything not listed is expected
   * closed. `filtered` is an access function that returns a query, e.g.
   * `{ _status: { equals: 'published' } }`.
   */
  public?: Record<string, PublicAccess>
  /**
   * Custom endpoints someone has read and accepted, with why. Key:
   * `<slug>:<METHOD> <path>`, or `root:<METHOD> <path>` for config-level ones.
   */
  reviewedEndpoints?: Record<string, string>
  /** Extra field names treated as sensitive, on top of the defaults. */
  sensitiveFields?: string[]
  /** Sensitive fields readable on purpose, as `<slug>.<field path>`. */
  allowFields?: string[]
  /** Global settings the site keeps on purpose. */
  allow?: { graphQL?: boolean; emptyCsrf?: boolean }
  /**
   * A Payload instance, for access functions that query through `req.payload`.
   * Without it, such a function is reported as `access-error`.
   */
  payload?: Payload
}
