import { tagWindow } from './tags.js'

type Params = Record<string, unknown>

/** One event for both tags. Each part is optional: send what applies to each. */
export type AnalyticsEvent = {
  ga4?: { name: string; params: Params }
  /** `eventId` dedupes the browser event with the same one sent by the Conversions API. */
  meta?: { name: string; params?: Params; eventId?: string }
}

/** Sends an event. A no-op for a tag that isn't loaded (no consent, no id): never throws. */
export type Track = (event: AnalyticsEvent) => void

/** Meta's standard events go with `track`; any other name with `trackCustom`. */
export const META_STANDARD_EVENTS = new Set([
  'AddPaymentInfo',
  'AddToCart',
  'AddToWishlist',
  'CompleteRegistration',
  'Contact',
  'CustomizeProduct',
  'Donate',
  'FindLocation',
  'InitiateCheckout',
  'Lead',
  'PageView',
  'Purchase',
  'Schedule',
  'Search',
  'StartTrial',
  'SubmitApplication',
  'Subscribe',
  'ViewContent',
])

export const track: Track = ({ ga4, meta }) => {
  const { gtag, fbq } = tagWindow()
  if (ga4 && gtag) gtag('event', ga4.name, ga4.params)
  if (meta && fbq) {
    const method = META_STANDARD_EVENTS.has(meta.name) ? 'track' : 'trackCustom'
    fbq(method, meta.name, meta.params ?? {}, ...(meta.eventId ? [{ eventID: meta.eventId }] : []))
  }
}
