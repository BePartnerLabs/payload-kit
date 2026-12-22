// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"handleDisabledFileLoadingAsSuccess":true}}
import { afterEach, describe, expect, it } from 'vitest'
import {
  cleanIds,
  contact,
  generateLeadEvent,
  isPrivateReferrer,
  isPrivateUrl,
  loadGoogleAnalytics,
  loadMetaPixel,
  loginEvent,
  search,
  searchEvent,
  selectContentEvent,
  shareEvent,
  signUpEvent,
  stopTags,
  track,
} from './index.js'

const ga4 = 'G-ABC1234567'
const metaPixel = '123456789012345'
const w = window as unknown as Record<string, unknown> & {
  dataLayer?: ArrayLike<unknown>[]
  fbq?: { queue: unknown[] }
}
const scripts = () => [...document.querySelectorAll('script')].map((s) => new URL(s.src).hostname)
const lastGtag = () => Array.from(w.dataLayer?.at(-1) ?? [])

afterEach(() => {
  document.head.replaceChildren()
  for (const name of ['gtag', 'dataLayer', 'fbq', '_fbq', `ga-disable-${ga4}`]) {
    Reflect.deleteProperty(window, name)
  }
})

describe('ids and private URLs', () => {
  it('reads ids without the spaces of a paste and ignores what is not an id', () => {
    expect(cleanIds({ ga4: ` ${ga4}\n`, metaPixel })).toEqual({ ga4, metaPixel })
    expect(cleanIds({ ga4: 'UA-1234-5', metaPixel: "1');alert(1)//" })).toEqual({})
    expect(cleanIds(null)).toEqual({})
  })

  it('spots private parameters in the URL and the referrer, configurable', () => {
    expect(isPrivateUrl(new URLSearchParams('email=a%40b.cl&accessToken=x'))).toBe(true)
    expect(isPrivateUrl(new URLSearchParams('q=shoes'))).toBe(false)
    expect(isPrivateUrl(new URLSearchParams('session=x'), ['session'])).toBe(true)
    expect(isPrivateReferrer('https://site.test/orders/1?token=x')).toBe(true)
    expect(isPrivateReferrer('https://www.google.com/')).toBe(false)
    expect(isPrivateReferrer('')).toBe(false)
  })
})

describe('loading the tags', () => {
  it('GA4 loads once with its config', () => {
    loadGoogleAnalytics(ga4, { send_page_view: false })
    loadGoogleAnalytics(ga4)
    expect(scripts()).toEqual(['www.googletagmanager.com'])
    expect(lastGtag()).toEqual(['config', ga4, { send_page_view: false }])
  })

  it('the pixel starts without the automatic events', () => {
    loadMetaPixel(metaPixel)
    loadMetaPixel(metaPixel)
    expect(scripts()).toEqual(['connect.facebook.net'])
    expect(w.fbq?.queue).toEqual([
      ['set', 'autoConfig', false, metaPixel],
      ['init', metaPixel],
      ['track', 'PageView'],
      // the second call only grants again (after a revoke it turns the pixel back on)
      ['consent', 'grant'],
    ])
  })

  it('revoking stops only what was asked and loaded, and says so', () => {
    expect(stopTags({ ga4 }, { analytics: true, marketing: true })).toBe(false)
    loadGoogleAnalytics(ga4)
    loadMetaPixel(metaPixel)
    expect(stopTags({ ga4, metaPixel }, { analytics: true })).toBe(true)
    expect(w[`ga-disable-${ga4}`]).toBe(true)
    expect(w.fbq?.queue).not.toContainEqual(['consent', 'revoke'])
    expect(stopTags({ ga4, metaPixel }, { marketing: true })).toBe(true)
    expect(w.fbq?.queue).toContainEqual(['consent', 'revoke'])
    // accepting again turns them back on, without loading twice
    loadGoogleAnalytics(ga4)
    loadMetaPixel(metaPixel)
    expect(w[`ga-disable-${ga4}`]).toBe(false)
    expect(w.fbq?.queue.at(-1)).toEqual(['consent', 'grant'])
    expect(scripts()).toHaveLength(2)
  })
})

describe('track', () => {
  it('is a no-op without tags', () => {
    expect(() => search({ searchTerm: 'x' })).not.toThrow()
  })

  it('sends each part to its tag, standard or custom, with the dedupe id', () => {
    loadGoogleAnalytics(ga4)
    loadMetaPixel(metaPixel)
    track({
      ga4: { name: 'purchase', params: { value: 1 } },
      meta: { name: 'Purchase', params: { value: 1 }, eventId: 'order-1' },
    })
    expect(lastGtag()).toEqual(['event', 'purchase', { value: 1 }])
    expect(w.fbq?.queue.at(-1)).toEqual(['track', 'Purchase', { value: 1 }, { eventID: 'order-1' }])
    track({ meta: { name: 'QuoteRequested' } })
    expect(w.fbq?.queue.at(-1)).toEqual(['trackCustom', 'QuoteRequested', {}])
  })

  it('only the loaded tag gets it', () => {
    loadMetaPixel(metaPixel)
    contact({ channel: 'whatsapp' })
    expect(w.dataLayer).toBeUndefined()
    expect(w.fbq?.queue.at(-1)).toEqual(['track', 'Contact', {}])
  })
})

describe('events', () => {
  it('map to GA4 recommended events and their Meta equivalent', () => {
    expect(signUpEvent({ method: 'google' }, { eventId: 'u1' })).toEqual({
      ga4: { name: 'sign_up', params: { method: 'google' } },
      meta: { name: 'CompleteRegistration', eventId: 'u1' },
    })
    expect(loginEvent()).toEqual({ ga4: { name: 'login', params: {} } })
    expect(searchEvent({ searchTerm: 'té' })).toEqual({
      ga4: { name: 'search', params: { search_term: 'té' } },
      meta: { name: 'Search', params: { search_string: 'té' } },
    })
    expect(shareEvent({ method: 'whatsapp', itemId: 'p1' })).toEqual({
      ga4: { name: 'share', params: { method: 'whatsapp', item_id: 'p1' } },
    })
    expect(selectContentEvent({ contentType: 'tab', contentId: 'specs' }).ga4?.name).toBe(
      'select_content',
    )
  })

  it('a lead carries its value only when there is one', () => {
    expect(generateLeadEvent({ leadSource: 'quote', value: 10000, currency: 'CLP' })).toEqual({
      ga4: {
        name: 'generate_lead',
        params: { value: 10000, currency: 'CLP', lead_source: 'quote' },
      },
      meta: { name: 'Lead', params: { value: 10000, currency: 'CLP' } },
    })
    expect(generateLeadEvent({ leadSource: 'contact-form' }).meta).toEqual({ name: 'Lead' })
  })
})
