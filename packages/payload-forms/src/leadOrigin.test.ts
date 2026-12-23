import { describe, expect, it } from 'vitest'
import { leadOrigin } from './index.js'

const request = (headers: Record<string, string>) => ({
  url: 'https://www.example.com/api/form-submissions/submit',
  headers: new Headers(headers),
})

describe('leadOrigin', () => {
  it('the page of this site, without its query string, and the campaign cookies', () => {
    expect(
      leadOrigin(
        request({
          referer: 'https://www.example.com/contact?utm_source=x#form',
          cookie: 'a=1; utm_source=newsletter; utm_campaign=summer%20sale',
        }),
      ),
    ).toEqual([
      { field: 'lead-source-page', value: '/contact' },
      { field: 'lead-utm-source', value: 'newsletter' },
      { field: 'lead-utm-campaign', value: 'summer sale' },
    ])
  })

  it('ignores a foreign referer: a third party can write anything there', () => {
    expect(leadOrigin(request({ referer: 'https://evil.test/contact' }))).toEqual([])
  })

  it('cleans and caps what comes from the browser; cookies and names are configurable', () => {
    const entries = leadOrigin(
      request({ cookie: `ref=${encodeURIComponent('a\nb')}; machine=${'x'.repeat(50)}` }),
      { cookies: { ref: 'lead-ref', machine: 'lead-machine' }, maxLength: 10 },
    )
    expect(entries).toEqual([
      { field: 'lead-ref', value: 'ab' },
      { field: 'lead-machine', value: 'x'.repeat(10) },
    ])
  })
})
