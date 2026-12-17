import { defineConsent } from '@be-partner-labs/payload-consent'
import { createRateLimiter } from '@be-partner-labs/payload-security'

export const consent = defineConsent({
  categories: ['analytics', 'marketing'],
  policyVersion: '2026-12',
})

// One visitor writes a few rows in a sitting (accept, reopen, save): lenient.
const isRateLimited = createRateLimiter({ windowMs: 60_000, max: 20 })

export const consentRateLimit = (req: { headers: Headers }) =>
  isRateLimited(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown')
