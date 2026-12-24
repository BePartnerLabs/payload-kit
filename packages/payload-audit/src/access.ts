import type { Payload, SanitizedConfig } from 'payload'
import type { AccessLevel } from './types.js'

type AnyAccess = (args: Record<string, unknown>) => unknown

/** Stands in for `req.payload`: what the config alone can answer. Anything else needs a real one. */
export const configPayload = (config?: SanitizedConfig): Payload => {
  const known: Record<PropertyKey, unknown> = config
    ? {
        config,
        collections: Object.fromEntries(config.collections.map((c) => [c.slug, { config: c }])),
      }
    : {}
  return new Proxy(known, {
    get(target, key) {
      if (Object.hasOwn(target, key)) return target[key]
      throw new Error('the access function uses req.payload: pass { payload } to auditConfig')
    },
  }) as unknown as Payload
}

/** The `req` of a visitor without a session, as an access function sees it. */
export const anonymousReq = (
  payload: Payload = configPayload(),
  persona: { user?: Record<string, unknown> | null; query?: object; context?: object } = {},
): Record<string, unknown> => ({
  user: persona.user ?? null,
  payload,
  headers: new Headers(),
  query: persona.query ?? {},
  context: persona.context ?? {},
  routeParams: {},
  payloadAPI: 'REST',
  t: (key: string) => key,
})

/** A query result counts as `filtered`; an empty query means everything. */
export const toLevel = (result: unknown): AccessLevel => {
  if (result === true) return 'open'
  if (result && typeof result === 'object') {
    return Object.keys(result).length === 0 ? 'open' : 'filtered'
  }
  return 'closed'
}

export type Evaluation = { level: AccessLevel } | { error: string }

/** Runs an access function. A missing one lets in anyone with a session, as in Payload. */
export const evaluate = async (
  fn: unknown,
  args: { req: Record<string, unknown> } & Record<string, unknown>,
): Promise<Evaluation> => {
  if (typeof fn !== 'function') return { level: args.req.user ? 'open' : 'closed' }
  try {
    return { level: toLevel(await (fn as AnyAccess)(args)) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

export const RANK: Record<AccessLevel, number> = { closed: 0, filtered: 1, open: 2 }
