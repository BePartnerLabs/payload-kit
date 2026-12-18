import { describe, expect, it } from 'vitest'
import { defineProposals } from './defineProposals.js'
import { proposalsMenu } from './menu.js'

const proposals = defineProposals({
  proposals: [
    {
      id: 'product-b',
      name: { en: 'Product B', es: 'Producto B' },
      matches: /^\/products\//,
      example: '/products/a',
    },
    { id: 'home-b', name: 'Home B', matches: '/', example: '/' },
  ],
})

describe('proposalsMenu', () => {
  it('lists every proposal with a link that turns it on', () => {
    expect(proposalsMenu(proposals)).toEqual({
      items: [
        { id: 'product-b', name: 'Product B', href: '/products/a?proposal=product-b' },
        { id: 'home-b', name: 'Home B', href: '/?proposal=home-b' },
      ],
      current: null,
      offHref: '?proposal=off',
    })
  })

  it('names in the locale and localizes the example', () => {
    const menu = proposalsMenu(proposals, {
      locale: 'es',
      localizePath: (route, locale) => `/${locale}${route.replace('/products', '/productos')}`,
    })
    expect(menu.items[0]).toEqual({
      id: 'product-b',
      name: 'Producto B',
      href: '/es/productos/a?proposal=product-b',
    })
    expect(menu.items[1]?.name).toBe('Home B')
  })

  it('marks the current one only when it still exists', () => {
    expect(proposalsMenu(proposals, { cookie: 'home-b' }).current).toBe('home-b')
    expect(proposalsMenu(proposals, { cookie: 'gone' }).current).toBeNull()
  })

  it('uses the configured parameter and off value', () => {
    const custom = defineProposals({
      proposals: [{ id: 'b', name: 'B', matches: '/', example: '/' }],
      param: 'p',
      off: 'none',
    })
    expect(proposalsMenu(custom)).toMatchObject({ items: [{ href: '/?p=b' }], offHref: '?p=none' })
  })
})
