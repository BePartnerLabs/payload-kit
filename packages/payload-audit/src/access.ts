import type { Payload } from 'payload'
import type { AccessLevel } from './types.js'

type AnyAccess = (args: Record<string, unknown>) => unknown

const missingPayload = new Proxy(
  {},
  {
    get() {
      throw new Error('the access function uses req.payload: pass { payload } to auditConfig')
    },
  },
)

/** The `req` of a visitor without a session, as an access function sees it. */
export const anonymousReq = (
  payload?: Payload,
  persona: { user?: Record<string, unknown> | null; query?: object; context?: object } = {},
): Record<string, unknown> => ({
  user: persona.user ?? null,
  payload: payload ?? missingPayload,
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

/** Runs an access function as an anonymous visitor. A missing one is closed (Payload's default needs a user). */
export const evaluate = async (fn: unknown, args: Record<string, unknown>): Promise<Evaluation> => {
  if (typeof fn !== 'function') return { level: 'closed' }
  try {
    return { level: toLevel(await (fn as AnyAccess)(args)) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

export const RANK: Record<AccessLevel, number> = { closed: 0, filtered: 1, open: 2 }
