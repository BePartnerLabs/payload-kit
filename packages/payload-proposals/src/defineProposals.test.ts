import { describe, expect, it } from 'vitest'
import { defineProposals } from './defineProposals.js'

// A site with English at the root and Spanish under /es, with a translated segment.
const splitPath = (pathname: string) => {
  const es = pathname === '/es' || pathname.startsWith('/es/')
  let route = es ? pathname.slice(3) || '/' : pathname
  if (es && (route === '/productos' || route.startsWith('/productos/'))) {
    route = `/products${route.slice('/productos'.length)}`
  }
  return { locale: es ? 'es' : 'en', route }
}

const proposals = defineProposals({
  proposals: [
    {
      id: 'new-product',
      name: 'New product page',
      matches: /^\/products\/[^/]+$/,
      example: '/products/a',
    },
    { id: 'home-b', name: { en: 'Home B', es: 'Inicio B' }, matches: '/', example: '/' },
  ],
  splitPath,
})
const decide = (
  pathname: string,
  extra: { param?: string; cookie?: string; session?: boolean } = {},
) => proposals.decide({ pathname, session: false, ...extra })

describe('decide', () => {
  it('leaves the published site alone without parameter, cookie and session', () => {
    for (const path of ['/', '/products/a', '/es/productos/a', '/about']) {
      expect(decide(path)).toEqual({ kind: 'none' })
      expect(decide(path, { cookie: 'new-product' })).toEqual({ kind: 'none' })
      expect(decide(path, { session: true })).toEqual({ kind: 'none' })
    }
  })

  it('turns a proposal on with a session, or sends to login without one', () => {
    expect(decide('/products/a', { param: 'new-product', session: true })).toEqual({
      kind: 'enable',
      id: 'new-product',
    })
    expect(decide('/products/a', { param: 'new-product' })).toEqual({ kind: 'login' })
  })

  it('turns off with off or an unknown id', () => {
    expect(decide('/', { param: 'off', session: true })).toEqual({ kind: 'disable' })
    expect(decide('/', { param: 'closed-one', session: true })).toEqual({ kind: 'disable' })
  })

  it('rewrites matching routes in every locale to the internal route', () => {
    const on = { cookie: 'new-product', session: true }
    expect(decide('/products/a', on)).toEqual({
      kind: 'rewrite',
      id: 'new-product',
      to: '/en/proposal-preview/new-product/products/a',
    })
    expect(decide('/es/productos/a', on)).toMatchObject({
      to: '/es/proposal-preview/new-product/products/a',
    })
    expect(decide('/about', on)).toEqual({ kind: 'none' })
    expect(decide('/es', { cookie: 'home-b', session: true })).toMatchObject({
      to: '/es/proposal-preview/home-b',
    })
  })

  it('blocks the internal route requested by hand', () => {
    expect(decide('/es/proposal-preview/new-product/products/a', { session: true })).toEqual({
      kind: 'block',
      locale: 'es',
    })
  })

  it('works without locales', () => {
    const plain = defineProposals({
      proposals: [{ id: 'x', name: 'X', matches: (r) => r.startsWith('/blog'), example: '/blog' }],
    })
    expect(plain.decide({ pathname: '/blog/a', cookie: 'x', session: true })).toMatchObject({
      to: '/proposal-preview/x/blog/a',
    })
  })
})

describe('defineProposals', () => {
  it('refuses ids that would break the URL or the off switch, and repeated ones', () => {
    const p = (id: string) => ({ id, name: id, matches: '/', example: '/' })
    expect(() => defineProposals({ proposals: [p('Bad Id')] })).toThrow()
    expect(() => defineProposals({ proposals: [p('off')] })).toThrow()
    expect(() => defineProposals({ proposals: [p('a'), p('a')] })).toThrow()
    expect(() => defineProposals({ proposals: [], segment: '_preview' })).toThrow()
  })

  it('finds proposals by id', () => {
    expect(proposals.find('home-b')?.example).toBe('/')
    expect(proposals.find(undefined)).toBeNull()
    expect(proposals.find('nope')).toBeNull()
  })
})
