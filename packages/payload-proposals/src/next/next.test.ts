import { NextRequest } from 'next/server.js'
import { describe, expect, it, vi } from 'vitest'
import { defineProposals } from '../defineProposals.js'

vi.mock('next/navigation.js', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

const {
  createProposalsProxy,
  getProposalsMenu,
  proposalMetadata,
  requireProposalSession,
  verifyProposalSession,
} = await import('./index.js')

const proposals = defineProposals({
  proposals: [{ id: 'b', name: 'B', matches: '/pricing', example: '/pricing' }],
})
const proxy = createProposalsProxy(proposals)
const request = (url: string, cookies: Record<string, string> = {}) =>
  new NextRequest(`https://site.test${url}`, {
    headers: {
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
    },
  })
const session = { 'payload-token': 'jwt' }

describe('createProposalsProxy', () => {
  it('lets the published site through', () => {
    expect(proxy(request('/pricing'))).toBeNull()
    expect(proxy(request('/pricing', { proposal: 'b' }))).toBeNull()
  })

  it('sends a link without session to the login, coming back to it', () => {
    const res = proxy(request('/pricing?proposal=b'))
    const location = new URL(res?.headers.get('location') ?? '')
    expect(location.pathname).toBe('/admin/login')
    expect(location.searchParams.get('redirect')).toBe('/pricing?proposal=b')
  })

  it('sets the cookie and cleans the URL, and removes it with off', () => {
    const on = proxy(request('/pricing?proposal=b&utm=x', session))
    expect(on?.headers.get('location')).toBe('https://site.test/pricing?utm=x')
    expect(on?.cookies.get('proposal')).toMatchObject({ value: 'b', httpOnly: true, path: '/' })

    const off = proxy(request('/pricing?proposal=off', { ...session, proposal: 'b' }))
    expect(off?.headers.get('location')).toBe('https://site.test/pricing')
    expect(off?.cookies.get('proposal')?.value).toBe('')
  })

  it('rewrites to the variant, never indexed nor publicly cached', () => {
    const res = proxy(request('/pricing', { ...session, proposal: 'b' }))
    expect(res?.headers.get('x-middleware-rewrite')).toBe(
      'https://site.test/proposal-preview/b/pricing',
    )
    expect(res?.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(res?.headers.get('cache-control')).toBe('private, no-store')
  })

  it('answers 404 to the internal route', () => {
    expect(proxy(request('/proposal-preview/b/pricing', session))?.status).toBe(404)
  })

  it('accepts its own session check and cookie prefix', () => {
    const custom = createProposalsProxy(proposals, { cookiePrefix: 'site' })
    expect(custom(request('/pricing', { 'site-token': 'x', proposal: 'b' }))).not.toBeNull()
    expect(custom(request('/pricing', { ...session, proposal: 'b' }))).toBeNull()
  })
})

describe('variant page helpers', () => {
  it('keeps the published metadata and adds noindex', () => {
    expect(proposalMetadata({ title: 'Pricing', alternates: { canonical: '/pricing' } })).toEqual({
      title: 'Pricing',
      alternates: { canonical: '/pricing' },
      robots: { index: false, follow: false },
    })
  })

  it('verifies the session with Payload and 404s without one', async () => {
    const payload = (user: unknown) =>
      // biome-ignore lint/suspicious/noExplicitAny: minimal Payload for the test
      ({ auth: async () => ({ user }) }) as any
    expect(await verifyProposalSession(payload({ id: 1 }), new Headers())).toBe(true)
    expect(await verifyProposalSession(payload(null), new Headers())).toBe(false)
    const broken = {
      auth: async () => {
        throw new Error('bad token')
      },
    } as unknown as Parameters<typeof verifyProposalSession>[0]
    expect(await verifyProposalSession(broken, new Headers())).toBe(false)
    await expect(requireProposalSession(payload(null), new Headers())).rejects.toThrow(
      'NEXT_NOT_FOUND',
    )
  })
})

describe('getProposalsMenu', () => {
  const payload = (user: unknown) =>
    ({ auth: async () => ({ user }) }) as unknown as Parameters<typeof getProposalsMenu>[1]

  it('gives nothing to the public', async () => {
    expect(await getProposalsMenu(proposals, payload(null), new Headers())).toBeNull()
  })

  it('reads the current proposal from the httpOnly cookie', async () => {
    const headers = new Headers({ cookie: 'payload-token=jwt; proposal=b' })
    expect(await getProposalsMenu(proposals, payload({ id: 1 }), headers)).toEqual({
      items: [{ id: 'b', name: 'B', href: '/pricing?proposal=b' }],
      current: 'b',
      offHref: '?proposal=off',
    })
  })
})
