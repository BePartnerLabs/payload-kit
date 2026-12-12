import { unstable_cache } from 'next/cache.js'
import { NextResponse } from 'next/server.js'
import type { RedirectEntry } from '../buildRedirectEntries.js'

export type RedirectsRouteOptions = {
  /** Cache tag invalidated by `revalidateRedirects`. Default `redirects`. */
  tag?: string
}

/**
 * `GET` handler that serves the redirect table to the proxy, e.g. in
 * `app/next/redirects/route.ts`: `export const GET = createRedirectsRoute(() => getRedirectEntries(payload, …))`.
 * The table is cached under `tag`; the response itself is `no-store` because
 * the proxy keeps its own TTL and a CDN copy would outlive an editor's change.
 */
export const createRedirectsRoute = (
  getEntries: () => Promise<RedirectEntry[]>,
  { tag = 'redirects' }: RedirectsRouteOptions = {},
) => {
  const cached = unstable_cache(getEntries, ['payload-redirects', tag], { tags: [tag] })

  return async () => NextResponse.json(await cached(), { headers: { 'Cache-Control': 'no-store' } })
}
