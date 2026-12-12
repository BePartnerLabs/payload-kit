import { type NextRequest, NextResponse } from 'next/server.js'
import type { RedirectMatch } from './lookup.js'

/**
 * The proxy response for a match. A same-site redirect keeps the request's query
 * string, so campaign links (`?utm_source=…`) pointing at a moved URL keep their
 * attribution; parameters the destination already sets win. An absolute
 * destination gets nothing forwarded.
 */
export const redirectResponse = (req: NextRequest, { to, status }: RedirectMatch): NextResponse => {
  if (/^https?:\/\//i.test(to)) return NextResponse.redirect(to, status)

  const url = new URL(to, req.nextUrl.origin)
  const own = new Set(url.searchParams.keys())
  for (const [key, value] of req.nextUrl.searchParams) {
    if (!own.has(key)) url.searchParams.append(key, value)
  }
  return NextResponse.redirect(url, status)
}
