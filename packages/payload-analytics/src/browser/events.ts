import { type AnalyticsEvent, track } from './track.js'

/**
 * GA4's recommended events that aren't ecommerce, with their Meta equivalent
 * when there is one. Each `…Event` builds the event (pure); the plain name
 * sends it. Automatic and enhanced-measurement events are sent by gtag itself.
 */
type Options = { eventId?: string }

const meta = (name: string, params: Record<string, unknown> | undefined, { eventId }: Options) => ({
  name,
  ...(params ? { params } : {}),
  ...(eventId ? { eventId } : {}),
})
const defined = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined))

/** A completed sign-up. GA4 `sign_up`, Meta `CompleteRegistration`. */
export const signUpEvent = (
  { method }: { method?: string } = {},
  o: Options = {},
): AnalyticsEvent => ({
  ga4: { name: 'sign_up', params: defined({ method }) },
  meta: meta('CompleteRegistration', undefined, o),
})

/** A login. GA4 only: Meta has no login event. */
export const loginEvent = ({ method }: { method?: string } = {}): AnalyticsEvent => ({
  ga4: { name: 'login', params: defined({ method }) },
})

/** A search on the site. GA4 `search`, Meta `Search`. */
export const searchEvent = (
  { searchTerm }: { searchTerm: string },
  o: Options = {},
): AnalyticsEvent => ({
  ga4: { name: 'search', params: { search_term: searchTerm } },
  meta: meta('Search', { search_string: searchTerm }, o),
})

/** Something shared. GA4 only. */
export const shareEvent = (p: {
  method?: string
  contentType?: string
  itemId?: string
}): AnalyticsEvent => ({
  ga4: {
    name: 'share',
    params: defined({ method: p.method, content_type: p.contentType, item_id: p.itemId }),
  },
})

/** A piece of content chosen (a tab, a card, a download). GA4 only. */
export const selectContentEvent = (p: {
  contentType: string
  contentId: string
}): AnalyticsEvent => ({
  ga4: { name: 'select_content', params: { content_type: p.contentType, content_id: p.contentId } },
})

/** A form that brings a lead. GA4 `generate_lead`, Meta `Lead`. */
export const generateLeadEvent = (
  p: { leadSource: string; value?: number; currency?: string },
  o: Options = {},
): AnalyticsEvent => {
  const money = defined({ value: p.value, currency: p.currency })
  return {
    ga4: { name: 'generate_lead', params: { ...money, lead_source: p.leadSource } },
    meta: meta('Lead', Object.keys(money).length > 0 ? money : undefined, o),
  }
}

/** A contact click (WhatsApp, phone, email). A custom GA4 `contact`, Meta `Contact`. */
export const contactEvent = (
  { channel }: { channel: string },
  o: Options = {},
): AnalyticsEvent => ({
  ga4: { name: 'contact', params: { channel } },
  meta: meta('Contact', undefined, o),
})

export const signUp = (...a: Parameters<typeof signUpEvent>) => track(signUpEvent(...a))
export const login = (...a: Parameters<typeof loginEvent>) => track(loginEvent(...a))
export const search = (...a: Parameters<typeof searchEvent>) => track(searchEvent(...a))
export const share = (...a: Parameters<typeof shareEvent>) => track(shareEvent(...a))
export const selectContent = (...a: Parameters<typeof selectContentEvent>) =>
  track(selectContentEvent(...a))
export const generateLead = (...a: Parameters<typeof generateLeadEvent>) =>
  track(generateLeadEvent(...a))
export const contact = (...a: Parameters<typeof contactEvent>) => track(contactEvent(...a))
