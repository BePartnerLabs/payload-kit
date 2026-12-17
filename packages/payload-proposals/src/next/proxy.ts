import { type NextRequest, NextResponse } from 'next/server.js'
import type { Proposals } from '../defineProposals.js'

export type ProposalsProxyOptions = {
  /**
   * Whether the request has an admin session. Default: the Payload auth cookie
   * exists (`payload-token`). The proxy can't verify it without loading
   * Payload, so this **hides, it doesn't protect**: the variant page verifies
   * the session with `verifyProposalSession`.
   */
  hasSession?: (req: NextRequest) => boolean
  /** Payload's cookie prefix, for the default `hasSession`. Default `payload`. */
  cookiePrefix?: string
  /** Login page; it returns to `redirect`. Default `/admin/login`. */
  loginPath?: string
  /** Answer for the internal route requested by hand. Default: a bare 404. */
  notFound?: (req: NextRequest, locale?: string) => NextResponse
}

/**
 * The proposals step of the site's `proxy.ts`. Returns a response when it
 * handles the request, or `null` to go on with the rest of the proxy (i18n…).
 * Put it after anything that hides routes and before the i18n middleware: the
 * internal route carries its locale already.
 */
export const createProposalsProxy =
  (
    proposals: Proposals,
    {
      cookiePrefix = 'payload',
      hasSession = (req) => req.cookies.has(`${cookiePrefix}-token`),
      loginPath = '/admin/login',
      notFound = () => new NextResponse(null, { status: 404 }),
    }: ProposalsProxyOptions = {},
  ) =>
  (req: NextRequest): NextResponse | null => {
    const decision = proposals.decide({
      pathname: req.nextUrl.pathname,
      param: req.nextUrl.searchParams.get(proposals.param),
      cookie: req.cookies.get(proposals.cookieName)?.value,
      session: hasSession(req),
    })

    switch (decision.kind) {
      case 'none':
        return null
      case 'block':
        return notFound(req, decision.locale)
      case 'login': {
        const login = new URL(loginPath, req.nextUrl.origin)
        login.searchParams.set('redirect', `${req.nextUrl.pathname}${req.nextUrl.search}`)
        return NextResponse.redirect(login)
      }
      case 'enable':
      case 'disable': {
        // Clean URL: the link is shared once, then browsing doesn't drag the parameter.
        const clean = new URL(req.nextUrl)
        clean.searchParams.delete(proposals.param)
        const res = NextResponse.redirect(clean)
        if (decision.kind === 'enable') {
          res.cookies.set(proposals.cookieName, decision.id, {
            maxAge: proposals.maxAge,
            sameSite: 'lax',
            path: '/',
            httpOnly: true,
          })
        } else {
          res.cookies.delete(proposals.cookieName)
        }
        return res
      }
      case 'rewrite': {
        const res = NextResponse.rewrite(new URL(decision.to, req.nextUrl.origin))
        // A variant is never indexed nor cached under the public URL.
        res.headers.set('X-Robots-Tag', 'noindex, nofollow')
        res.headers.set('Cache-Control', 'private, no-store')
        return res
      }
    }
  }
