'use client'

import type { ConsentState } from '@be-partner-labs/payload-consent'
import { ConsentProvider } from '@be-partner-labs/payload-consent/react'
import { ConsentBanner, ConsentPreferencesButton } from '@be-partner-labs/payload-consent/ui'
import { useRouter } from 'next/navigation'
import { consent } from '../../../consent'

export const ConsentDemo = ({
  initial,
}: {
  initial: ConsentState<'analytics' | 'marketing'> | null
}) => {
  const router = useRouter()
  return (
    <ConsentProvider consent={consent} initial={initial} onChange={() => router.refresh()}>
      <ConsentBanner
        labels={{
          title: 'Cookie consent',
          description: 'This sandbox uses cookies to try the consent banner.',
          acceptAll: 'Accept all',
          reject: 'Reject',
          preferences: 'Preferences',
          save: 'Save preferences',
          necessary: 'Necessary',
          policy: 'Cookie policy',
        }}
        categories={{
          analytics: { label: 'Analytics', description: 'Usage statistics.' },
          marketing: { label: 'Marketing' },
        }}
        policyHref="/consent"
      />
      <ConsentPreferencesButton label="Cookie preferences" />
    </ConsentProvider>
  )
}
