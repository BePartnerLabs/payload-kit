export type Proposal = {
  /** What goes in `?proposal=`. Lowercase letters, digits and dashes: it is part of a URL. */
  id: string
  /** Name in the admin menu: a string, or one per admin language. */
  name: string | Record<string, string>
  /** Canonical routes this proposal replaces: a function, a RegExp, or an exact route. */
  matches: ((route: string) => boolean) | RegExp | string
  /** A canonical route where it applies, for the admin menu to open. */
  example: string
}

export type SplitPath = {
  /** Locale of the URL, when the site has them. */
  locale?: string
  /** The canonical route: the same for every locale (e.g. `/es/productos/x` → `/products/x`). */
  route: string
}

export type DefineProposalsOptions = {
  /** The open proposals. Empty: nothing is ever rewritten. */
  proposals: Proposal[]
  /** Query parameter that turns one on. Default `proposal`. */
  param?: string
  /** Cookie that keeps it on. Default `proposal`. */
  cookieName?: string
  /** Seconds. Default 30 days. */
  maxAge?: number
  /** Parameter value that turns it off. Default `off`. */
  off?: string
  /**
   * First segment of the internal route of a variant. Default `proposal-preview`.
   * No leading underscore: Next leaves `_folders` out of routing.
   */
  segment?: string
  /** URL → locale and canonical route. Default: no locales, the pathname is the route. */
  splitPath?: (pathname: string) => SplitPath
}

export type ProposalDecision =
  /** The internal route requested by hand: answer 404. */
  | { kind: 'block'; locale?: string }
  /** A valid `?proposal=<id>` with a session: set the cookie and go back to the clean URL. */
  | { kind: 'enable'; id: string }
  /** A valid `?proposal=<id>` without a session: log in, then come back. */
  | { kind: 'login' }
  /** `?proposal=off`, or an id that doesn't exist: drop the cookie and clean the URL. */
  | { kind: 'disable' }
  /** The cookie has a proposal that applies here: render the variant. */
  | { kind: 'rewrite'; to: string; id: string }
  /** Everything else: the published site. */
  | { kind: 'none' }

export type Proposals = {
  proposals: Proposal[]
  param: string
  cookieName: string
  maxAge: number
  off: string
  segment: string
  find: (id: string | null | undefined) => Proposal | null
  splitPath: (pathname: string) => SplitPath
  /** Whether a pathname is inside the variants' internal tree. */
  isInternal: (pathname: string) => boolean
  /** The internal route that renders a variant. */
  internalPath: (id: string, path: SplitPath) => string
  /**
   * What to do with a request, as a pure function: without the parameter and
   * without a valid cookie and session it is always `none`, so the published
   * site can't change by accident.
   */
  decide: (request: {
    pathname: string
    param?: string | null
    cookie?: string | null
    /** Whether the request has an admin session (see the proxy's `hasSession`). */
    session: boolean
  }) => ProposalDecision
}

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const matcher = (matches: Proposal['matches']) =>
  typeof matches === 'function'
    ? matches
    : matches instanceof RegExp
      ? (route: string) => matches.test(route)
      : (route: string) => route === matches

/** The site's open design proposals and how a request reaches them. */
export const defineProposals = ({
  proposals,
  param = 'proposal',
  cookieName = 'proposal',
  maxAge = 60 * 60 * 24 * 30,
  off = 'off',
  segment = 'proposal-preview',
  splitPath = (pathname) => ({ route: pathname }),
}: DefineProposalsOptions): Proposals => {
  const seen = new Set<string>()
  for (const { id } of proposals) {
    if (!ID.test(id))
      throw new Error(`defineProposals: "${id}" is not a valid id (a-z, 0-9, dashes)`)
    if (id === off) throw new Error(`defineProposals: "${off}" is reserved to turn proposals off`)
    if (seen.has(id)) throw new Error(`defineProposals: "${id}" is listed twice`)
    seen.add(id)
  }
  if (segment.startsWith('_')) {
    throw new Error('defineProposals: segment cannot start with "_" (Next does not route it)')
  }

  const matchers = new Map(proposals.map((p) => [p.id, matcher(p.matches)]))
  const find = (id: string | null | undefined) => (id && proposals.find((p) => p.id === id)) || null

  const isInternal = (pathname: string) => pathname.split('/').includes(segment)

  // The home is `/`: without this the internal route would end in a slash, and
  // Next answers a trailing slash with a redirect instead of the page.
  const internalPath = (id: string, { locale, route }: SplitPath) =>
    `${locale ? `/${locale}` : ''}/${segment}/${id}${route === '/' ? '' : route}`

  const decide: Proposals['decide'] = ({ pathname, param: value, cookie, session }) => {
    if (isInternal(pathname)) return { kind: 'block', locale: splitPath(pathname).locale }

    if (value) {
      // An id no longer listed (an old link) leaves no meaningless cookie behind.
      if (value === off || !find(value)) return { kind: 'disable' }
      return session ? { kind: 'enable', id: value } : { kind: 'login' }
    }

    // Without a session the cookie means nothing: whoever logged out sees the published site.
    if (!session) return { kind: 'none' }
    const proposal = find(cookie)
    if (!proposal) return { kind: 'none' }

    const path = splitPath(pathname)
    if (!matchers.get(proposal.id)?.(path.route)) return { kind: 'none' }
    return { kind: 'rewrite', id: proposal.id, to: internalPath(proposal.id, path) }
  }

  return {
    proposals,
    param,
    cookieName,
    maxAge,
    off,
    segment,
    find,
    splitPath,
    isInternal,
    internalPath,
    decide,
  }
}
