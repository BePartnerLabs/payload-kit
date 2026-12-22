'use client'

import { useEffect, useRef } from 'react'
import {
  type AnalyticsIds,
  isPrivateReferrer,
  isPrivateUrl,
  PRIVATE_PARAMS,
} from '../browser/ids.js'
import { loadGoogleAnalytics, loadMetaPixel, stopTags } from '../browser/tags.js'

export type SiteTagsProps = AnalyticsIds & {
  /** Consent for analytics (GA4). */
  analytics: boolean
  /** Consent for marketing (Meta Pixel). */
  marketing: boolean
  /** Parameters that make a URL private. Default `token`, `email`, `accessToken`. */
  privateParams?: readonly string[]
}

/**
 * Loads each tag once its category is accepted, never on a private URL, and
 * stops it if the consent is revoked. Renders nothing. Use `ConsentSiteTags`
 * (`/consent`) to take the consent from `payload-consent`.
 */
export function SiteTags({
  ga4,
  metaPixel,
  analytics,
  marketing,
  privateParams = PRIVATE_PARAMS,
}: SiteTagsProps) {
  const previous = useRef({ analytics: false, marketing: false })

  useEffect(() => {
    const blocked =
      isPrivateUrl(new URLSearchParams(window.location.search), privateParams) ||
      isPrivateReferrer(document.referrer, privateParams)
    if (!blocked) {
      if (ga4 && analytics) loadGoogleAnalytics(ga4)
      if (metaPixel && marketing) loadMetaPixel(metaPixel)
    }
    stopTags(
      { ga4, metaPixel },
      {
        analytics: previous.current.analytics && !analytics,
        marketing: previous.current.marketing && !marketing,
      },
    )
    previous.current = { analytics, marketing }
  }, [ga4, metaPixel, analytics, marketing, privateParams])

  return null
}
