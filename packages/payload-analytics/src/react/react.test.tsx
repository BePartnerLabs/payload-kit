// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"handleDisabledFileLoadingAsSuccess":true}}
import { defineConsent } from '@be-partner-labs/payload-consent'
import { ConsentProvider } from '@be-partner-labs/payload-consent/react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ConsentSiteTags } from '../consent/index.js'
import { SiteTags } from './index.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ga4 = 'G-ABC1234567'
const metaPixel = '123456789012345'
const w = window as unknown as Record<string, unknown> & { fbq?: { queue: unknown[] } }
const scripts = () => [...document.querySelectorAll('script')].map((s) => new URL(s.src).hostname)

let root: Root
let container: HTMLElement
const tags = (analytics: boolean, marketing: boolean) =>
  act(() =>
    root.render(
      <SiteTags ga4={ga4} metaPixel={metaPixel} analytics={analytics} marketing={marketing} />,
    ),
  )

beforeEach(() => {
  container = document.createElement('div')
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  document.head.replaceChildren()
  window.history.replaceState(null, '', '/')
  for (const name of ['gtag', 'dataLayer', 'fbq', '_fbq', `ga-disable-${ga4}`]) {
    Reflect.deleteProperty(window, name)
  }
})

describe('SiteTags', () => {
  it('loads nothing before consent, then only the accepted tag', () => {
    tags(false, false)
    expect(scripts()).toEqual([])
    tags(false, true)
    expect(scripts()).toEqual(['connect.facebook.net'])
  })

  it('never loads on a private URL', () => {
    window.history.replaceState(null, '', '/orders/1?email=a%40b.cl&accessToken=x')
    tags(true, true)
    expect(scripts()).toEqual([])
  })

  it('stops a tag when its consent is revoked, and turns it back on', () => {
    tags(true, true)
    tags(true, false)
    expect(w.fbq?.queue).toContainEqual(['consent', 'revoke'])
    expect(w[`ga-disable-${ga4}`]).toBe(false)
    tags(true, true)
    expect(w.fbq?.queue.at(-1)).toEqual(['consent', 'grant'])
  })
})

describe('ConsentSiteTags', () => {
  it('takes the consent from payload-consent', () => {
    const consent = defineConsent({ categories: ['analytics', 'marketing'] })
    act(() =>
      root.render(
        <ConsentProvider
          consent={consent}
          initial={consent.decide({ analytics: true })}
          endpoint={false}
        >
          <ConsentSiteTags ga4={ga4} metaPixel={metaPixel} />
        </ConsentProvider>,
      ),
    )
    expect(scripts()).toEqual(['www.googletagmanager.com'])
  })
})
