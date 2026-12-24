import type { Payload } from 'payload'

/** What an anonymous visitor gets from an access function. */
export type AccessLevel = 'closed' | 'filtered' | 'open'

export type Operation = 'read' | 'readVersions' | 'create' | 'update' | 'delete'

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
  | 'persona-access'
  | 'privileged-field-writable'
  | 'mcp-exposure'
  | 'mcp-tool-unreviewed'
  | 'mcp-access'
  | 'mcp-unreadable'

export type Finding = {
  code: FindingCode
  severity: Severity
  /** What it is about: `pages.read`, `users.email`, `submissions:GET /:id/file-url`, `config.cors`. */
  target: string
  message: string
}

export type McpOperation = 'find' | 'create' | 'update' | 'delete'

export type Persona = {
  /** `req.user`: include `collection` and whatever the access functions read (`roles`, `id`). `null` for a guest. */
  user?: Record<string, unknown> | null
  /** `req.query`, e.g. `{ secret: 'any' }` for a guest cart. */
  query?: Record<string, unknown>
  /** `req.context`. */
  context?: Record<string, unknown>
  /** What this persona may do beyond `public`. */
  allowed?: Record<string, PublicAccess>
  /** Payload 4: this persona may use MCP on purpose. */
  mcp?: boolean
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
   * Other visitors to audit, by name: a logged-in customer, a guest with a cart
   * secret in the query, an MCP API key. Each one starts from `public` and adds
   * what `allowed` grants it. Not meant for admins: an admin may do anything.
   */
  personas?: Record<string, Persona>
  /**
   * Fields nobody but an admin may write (default `['roles']`). Checked for the
   * anonymous visitor and every persona wherever they can create or update.
   */
  privilegedFields?: string[]
  /** What `@payloadcms/plugin-mcp` may expose, checked when the plugin is installed. */
  mcp?: {
    /**
     * Operations per slug. On Payload 3, what API keys may be granted. On Payload 4 it is
     * only checked when given: every tool is on by default and follows the user's access.
     */
    expose?: Record<string, McpOperation[]>
    /**
     * Custom tools someone has reviewed. On Payload 4 also `<slug>.<tool>` for the ones of a
     * collection or global, `prompt:<name>` and `resource:<name>`.
     */
    tools?: string[]
    /** Payload 4: visitors without a session may use MCP on purpose. */
    anonymous?: boolean
    /** Payload 4: someone has reviewed the plugin's `overrideGetAuthorizedMCP`. */
    customAuth?: boolean
  }
  /**
   * A Payload instance, for access functions that query through `req.payload`.
   * Without it they only get `config` and `collections`, and one that uses
   * anything else is reported as `access-error`.
   */
  payload?: Payload
}
