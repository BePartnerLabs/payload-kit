import { describe, expect, it, vi } from 'vitest'
import type { RedirectEntry } from '../buildRedirectEntries.js'
import { createPathNormalizer } from '../normalizePath.js'
import { createRedirectLookup } from './lookup.js'

const ORIGIN = 'https://example.com'
const normalizer = createPathNormalizer({ locales: ['en', 'es'], defaultLocale: 'en' })

const table: RedirectEntry[] = [
  { from: '/old-page', to: '/new-page', status: 301 },
  { from: '/blog/2020/post', to: '/news', status: 301 },
  { from: '/promo', to: '/sale', status: 302 },
]

const okFetch = (entries = table) =>
  vi.fn(
    async (_input: URL | RequestInfo, _init?: RequestInit) =>
      ({ ok: true, json: async () => entries }) as unknown as Response,
  )

const setup = (fetch = okFetch(), ttlMs?: number) => ({
  fetch,
  ...createRedirectLookup({ normalizer, fetch, ttlMs }),
})

describe('createRedirectLookup', () => {
  it('matches regardless of casing, trailing slash and segments', async () => {
    const { findRedirect } = setup()
    expect(await findRedirect('/Old-Page/', ORIGIN)).toEqual({ to: '/new-page', status: 301 })
    expect(await findRedirect('/blog/2020/post/', ORIGIN)).toEqual({ to: '/news', status: 301 })
    expect(await findRedirect('/promo', ORIGIN)).toEqual({ to: '/sale', status: 302 })
    expect(await findRedirect('/real-page', ORIGIN)).toBeNull()
  })

  it("re-applies the visitor's locale", async () => {
    const { findRedirect } = setup()
    expect(await findRedirect('/es/old-page', ORIGIN)).toEqual({ to: '/es/new-page', status: 301 })
  })

  it('reads the table from the endpoint once per TTL', async () => {
    vi.useFakeTimers()
    const { findRedirect, fetch } = setup(okFetch(), 1_000)
    await findRedirect('/old-page', ORIGIN)
    await findRedirect('/promo', ORIGIN)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(String(fetch.mock.calls[0]?.[0])).toBe('https://example.com/next/redirects')

    vi.advanceTimersByTime(1_001)
    await findRedirect('/old-page', ORIGIN)
    expect(fetch).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('keeps the last table when the endpoint fails, and matches nothing before the first load', async () => {
    const fetch = vi.fn(
      async (_input: URL | RequestInfo, _init?: RequestInit) =>
        ({ ok: false, status: 500 }) as Response,
    )
    const lookup = setup(fetch, 0)
    expect(await lookup.findRedirect('/old-page', ORIGIN)).toBeNull()

    fetch.mockImplementationOnce(okFetch())
    expect(await lookup.findRedirect('/old-page', ORIGIN)).not.toBeNull()
    expect(await lookup.findRedirect('/old-page', ORIGIN)).toEqual({ to: '/new-page', status: 301 })
  })
})
