/**
 * Normalizes a comma-separated list of path prefixes (`"/es, machines/"` →
 * `["/es", "/machines"]`). Handy when the list comes from an env var.
 */
export const parsePathList = (raw: string | null | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map((path) => path.trim())
    .filter(Boolean)
    .map((path) => (path.startsWith('/') ? path : `/${path}`))
    .map((path) => (path.length > 1 ? path.replace(/\/+$/, '') : path))

export type PathGateOptions = {
  /** Path prefixes that need a session, e.g. `['/es', '/machines']`. */
  paths: string[]
  /** Session cookie name. Default `payload-token`. */
  cookieName?: string
}

/**
 * Keeps paths behind a login while their content is under review, for the
 * proxy: a visitor without a session is sent elsewhere.
 *
 * **It hides, it does not protect.** It checks that the session cookie
 * exists, not that it is valid, and a cookie is trivial to forge. Fine for
 * unapproved copy or pages that should not be indexed; for anything
 * confidential, verify the token.
 */
export const createPathGate = ({ paths, cookieName = 'payload-token' }: PathGateOptions) => {
  const prefixes = parsePathList(paths.join(','))

  return {
    /** Prefix match on a segment boundary: `/es` gates `/es/faq`, not `/estadisticas`. */
    isGated: (pathname: string): boolean =>
      prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)),
    /** Whether the session cookie is present, from its names (e.g. `req.cookies.getAll().map(c => c.name)`). */
    hasSession: (cookieNames: Iterable<string>): boolean => {
      for (const name of cookieNames) if (name === cookieName) return true
      return false
    },
  }
}
