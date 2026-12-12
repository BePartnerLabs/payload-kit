import type { RedirectEntry } from '../buildRedirectEntries.js'
import type { PathNormalizer } from '../normalizePath.js'

export type RedirectMatch = { to: string; status: 301 | 302 }

export type RedirectLookupOptions = {
  /** The same normalizer the plugin uses, so both sides agree on the key. */
  normalizer: PathNormalizer
  /** Path of the route that serves the table. Default `/next/redirects`. */
  endpoint?: string
  /** How long a fetched table is reused. Default 60 s: ~1 fetch per minute under load, and editors see changes quickly. */
  ttlMs?: number
  /** A slow table never holds up a page request. Default 2 s. */
  timeoutMs?: number
  /** Injected in tests. Default global `fetch`. */
  fetch?: typeof fetch
}

/**
 * Redirect matching for the proxy. The proxy can't import Payload (it would pull
 * the CMS and the database driver into every request), so it reads the table from
 * the route created with `createRedirectsRoute` and keeps it in memory.
 */
export const createRedirectLookup = ({
  normalizer,
  endpoint = '/next/redirects',
  ttlMs = 60_000,
  timeoutMs = 2_000,
  fetch: fetchImpl = fetch,
}: RedirectLookupOptions) => {
  let cache: { map: Map<string, RedirectEntry>; at: number } | null = null

  const load = async (origin: string): Promise<Map<string, RedirectEntry>> => {
    if (cache && Date.now() - cache.at < ttlMs) return cache.map

    try {
      const res = await fetchImpl(new URL(endpoint, origin), {
        signal: AbortSignal.timeout(timeoutMs),
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`redirects endpoint returned ${res.status}`)

      const entries = (await res.json()) as RedirectEntry[]
      cache = { map: new Map(entries.map((entry) => [entry.from, entry])), at: Date.now() }
      return cache.map
    } catch {
      // Keep serving the last known table while the endpoint is unhappy; with
      // nothing cached yet, match nothing rather than fail the request.
      return cache?.map ?? new Map()
    }
  }

  /** The redirect for a requested path, with the visitor's locale re-applied, or `null`. */
  const findRedirect = async (pathname: string, origin: string): Promise<RedirectMatch | null> => {
    const { path, locale } = normalizer.normalizePath(pathname)
    const entry = (await load(origin)).get(path)
    if (!entry) return null
    return { to: normalizer.applyLocale(entry.to, locale), status: entry.status }
  }

  return { findRedirect, reset: () => (cache = null) }
}
