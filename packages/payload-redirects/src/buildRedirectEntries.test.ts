import { describe, expect, it, vi } from 'vitest'
import { buildRedirectEntries, type RedirectDoc } from './buildRedirectEntries.js'
import { createPathNormalizer } from './normalizePath.js'

const { normalizePath } = createPathNormalizer({ locales: ['en', 'es'] })

const toUrl = (id: number, from: string, url: string, type = '301'): RedirectDoc => ({
  id,
  from,
  type,
  to: { url },
})

describe('buildRedirectEntries', () => {
  it('normalizes from and keeps the status', () => {
    const entries = buildRedirectEntries(
      [toUrl(1, '/Old-Page/', '/new-page'), toUrl(2, '/promo', '/sale', '302')],
      { normalizePath },
    )
    expect(entries).toEqual([
      { from: '/old-page', to: '/new-page', status: 301 },
      { from: '/promo', to: '/sale', status: 302 },
    ])
  })

  it('resolves references with the default resolver', () => {
    const entries = buildRedirectEntries(
      [
        { id: 1, from: '/a', to: { reference: { relationTo: 'pages', value: { slug: 'about' } } } },
        { id: 2, from: '/b', to: { reference: { relationTo: 'posts', value: { slug: 'hello' } } } },
      ],
      { normalizePath },
    )
    expect(entries.map((e) => e.to)).toEqual(['/about', '/posts/hello'])
  })

  it('uses a custom resolver for nested pages', () => {
    const resolvePath = vi.fn(() => '/parent/child')
    const [entry] = buildRedirectEntries(
      [
        {
          id: 1,
          from: '/old',
          to: { reference: { relationTo: 'pages', value: { slug: 'child' } } },
        },
      ],
      { normalizePath, resolvePath },
    )
    expect(entry?.to).toBe('/parent/child')
    expect(resolvePath).toHaveBeenCalledWith('pages', { slug: 'child' })
  })

  it('drops rows without destination, self-redirects and shadows of live pages', () => {
    const onSkip = vi.fn()
    const entries = buildRedirectEntries(
      [
        { id: 1, from: '/nowhere', to: {} },
        { id: 2, from: '/unresolved', to: { reference: { relationTo: 'pages', value: 7 } } },
        toUrl(3, '/loop/', '/LOOP'),
        toUrl(4, '/about', '/contact'),
        toUrl(5, '/keep', '/kept'),
      ],
      { normalizePath, livePaths: new Set(['/about']), onSkip },
    )
    expect(entries.map((e) => e.from)).toEqual(['/keep'])
    expect(onSkip).toHaveBeenCalledTimes(4)
  })

  // Regression: a reference without relationTo produced a broken entry.
  it('drops a reference without relationTo', () => {
    const onSkip = vi.fn()
    const entries = buildRedirectEntries(
      [
        { id: 1, from: '/a', to: { reference: { value: { slug: 'about' } } } },
        { id: 2, from: '/b', to: { reference: { relationTo: null, value: { slug: 'about' } } } },
      ],
      { normalizePath, onSkip },
    )
    expect(entries).toEqual([])
    expect(onSkip).toHaveBeenCalledTimes(2)
  })
})
