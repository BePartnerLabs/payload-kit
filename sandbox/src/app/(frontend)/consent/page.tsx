import { hasConsent } from '@be-partner-labs/payload-consent'
import { getConsent } from '@be-partner-labs/payload-consent/next'
import { consent } from '../../../consent'
import { ConsentDemo } from './ConsentDemo'

export const dynamic = 'force-dynamic'

export default async function ConsentPage() {
  const state = await getConsent(consent)
  return (
    <main>
      <h1>payload-consent</h1>
      <p data-testid="analytics">analytics: {hasConsent(state, 'analytics') ? 'on' : 'off'}</p>
      <ConsentDemo initial={state} />
    </main>
  )
}
