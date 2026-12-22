/** Measurement ids. Public: they travel to the browser. Secrets never go here. */
export type AnalyticsIds = { ga4?: string; metaPixel?: string }

export const GA4_ID = /^G-[A-Z0-9]{4,20}$/
export const META_PIXEL_ID = /^\d{10,20}$/

const clean = (value: unknown, pattern: RegExp) => {
  const id = typeof value === 'string' ? value.trim() : ''
  return pattern.test(id) ? id : undefined
}

/** Ids without the spaces of a paste. Anything that isn't an id counts as empty. */
export const cleanIds = (input?: { ga4?: unknown; metaPixel?: unknown } | null): AnalyticsIds => {
  const ga4 = clean(input?.ga4, GA4_ID)
  const metaPixel = clean(input?.metaPixel, META_PIXEL_ID)
  return { ...(ga4 ? { ga4 } : {}), ...(metaPixel ? { metaPixel } : {}) }
}

/** Query parameters that carry private data (a guest's order link, a payment return). */
export const PRIVATE_PARAMS = ['token', 'email', 'accessToken'] as const

/**
 * Whether a URL's parameters carry private data. Both tags send the whole URL
 * and the referrer, so they never load on one of these.
 */
export const isPrivateUrl = (
  params: { has: (name: string) => boolean },
  names: readonly string[] = PRIVATE_PARAMS,
) => names.some((name) => params.has(name))

/** The same for `document.referrer`: a link opened from one of those pages. */
export const isPrivateReferrer = (referrer: string, names: readonly string[] = PRIVATE_PARAMS) =>
  URL.canParse(referrer) && isPrivateUrl(new URL(referrer).searchParams, names)
