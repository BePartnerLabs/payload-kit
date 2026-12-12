import { NextRequest } from 'next/server.js'
import { describe, expect, it } from 'vitest'
import { redirectResponse } from './response.js'

const location = (url: string, to: string, status: 301 | 302 = 301) => {
  const res = redirectResponse(new NextRequest(url), { to, status })
  return { status: res.status, location: res.headers.get('location') }
}

describe('redirectResponse', () => {
  it('keeps the query string on a same-site redirect', () => {
    expect(location('https://example.com/old?utm_source=mail&utm_medium=email', '/')).toEqual({
      status: 301,
      location: 'https://example.com/?utm_source=mail&utm_medium=email',
    })
  })

  it('does not override parameters the destination sets', () => {
    expect(
      location('https://example.com/promo?utm_campaign=a&ref=x', '/sale?utm_campaign=b', 302),
    ).toEqual({ status: 302, location: 'https://example.com/sale?utm_campaign=b&ref=x' })
  })

  it('forwards nothing to an absolute destination', () => {
    expect(
      location('https://example.com/out?utm_source=mail', 'https://other.example.org/x'),
    ).toEqual({ status: 301, location: 'https://other.example.org/x' })
  })
})
