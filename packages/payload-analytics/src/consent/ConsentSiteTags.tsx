'use client'

import { hasConsent } from '@be-partner-labs/payload-consent'
import { useConsent } from '@be-partner-labs/payload-consent/react'
import { SiteTags, type SiteTagsProps } from '../react/SiteTags.js'

export type ConsentSiteTagsProps = Omit<SiteTagsProps, 'analytics' | 'marketing'> & {
  /** The site's consent categories for each tag. Default `analytics` and `marketing`. */
  categories?: { analytics?: string; marketing?: string }
}

/** `SiteTags` with the consent of `payload-consent`. Inside its `ConsentProvider`. */
export function ConsentSiteTags({ categories = {}, ...props }: ConsentSiteTagsProps) {
  const { state } = useConsent()
  return (
    <SiteTags
      {...props}
      analytics={hasConsent(state, categories.analytics ?? 'analytics')}
      marketing={hasConsent(state, categories.marketing ?? 'marketing')}
    />
  )
}
