/** What a visitor decided, as stored in the cookie. */
export type ConsentState<C extends string = string> = {
  /** Random id of this decision; the same one goes to the server log. */
  id: string
  /** ISO date of the decision. */
  at: string
  /** Policy version the visitor agreed to, when the site sets one. */
  version?: string
  choices: Record<C, boolean>
}

export type DefineConsentOptions<C extends string> = {
  /** Optional cookie categories, e.g. `['analytics', 'marketing']`. Strictly necessary cookies need no consent and are not listed. */
  categories: readonly C[]
  /** Default `consent`. */
  cookieName?: string
  /** Seconds. Default one year. */
  maxAge?: number
  /**
   * Version of the cookie policy. When it changes, earlier decisions stop
   * counting and the banner asks again.
   */
  policyVersion?: string
}

export type Consent<C extends string = string> = {
  categories: readonly C[]
  cookieName: string
  maxAge: number
  policyVersion?: string
  /** The decision in a cookie value, or `null` if it is missing, malformed or for another policy version. */
  parse: (raw: string | undefined | null) => ConsentState<C> | null
  /** A new decision. Unknown categories are dropped; missing ones are `false`. */
  decide: (choices: Partial<Record<string, boolean>>, id?: string) => ConsentState<C>
  /** The cookie value of a decision (URI-encoded JSON). */
  serialize: (state: ConsentState<C>) => string
  /** A full `document.cookie` assignment for a decision. */
  cookie: (state: ConsentState<C>, options?: { secure?: boolean }) => string
}

/** Whether a category was accepted. No decision means no. */
export const hasConsent = <C extends string>(
  state: ConsentState<C> | null | undefined,
  category: C,
): boolean => state?.choices[category] === true

/** A random id for a decision. */
export const newConsentId = (): string =>
  typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

/**
 * The site's consent rules, shared by the plugin (server log), the server
 * read (`/next`) and the banner, so the three agree on the cookie.
 */
export const defineConsent = <const C extends string>({
  categories,
  cookieName = 'consent',
  maxAge = 31_536_000,
  policyVersion,
}: DefineConsentOptions<C>): Consent<C> => {
  if (categories.length === 0) throw new Error('defineConsent: list at least one category')

  const pickChoices = (source: unknown): Record<C, boolean> => {
    const record = source && typeof source === 'object' ? (source as Record<string, unknown>) : {}
    return Object.fromEntries(categories.map((c) => [c, record[c] === true])) as Record<C, boolean>
  }

  const parse = (raw: string | undefined | null): ConsentState<C> | null => {
    if (!raw) return null
    let value: unknown
    try {
      value = JSON.parse(decodeURIComponent(raw))
    } catch {
      return null
    }
    if (!value || typeof value !== 'object') return null
    const { id, at, version, choices } = value as Record<string, unknown>
    if (typeof id !== 'string' || typeof at !== 'string') return null
    if (!choices || typeof choices !== 'object') return null
    if ((version ?? undefined) !== policyVersion) return null
    return {
      id,
      at,
      ...(policyVersion ? { version: policyVersion } : {}),
      choices: pickChoices(choices),
    }
  }

  const decide = (choices: Partial<Record<string, boolean>>, id = newConsentId()) => ({
    id,
    at: new Date().toISOString(),
    ...(policyVersion ? { version: policyVersion } : {}),
    choices: pickChoices(choices),
  })

  const serialize = (state: ConsentState<C>) => encodeURIComponent(JSON.stringify(state))

  const cookie = (state: ConsentState<C>, { secure = false } = {}) =>
    `${cookieName}=${serialize(state)}; path=/; max-age=${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`

  return { categories, cookieName, maxAge, policyVersion, parse, decide, serialize, cookie }
}
