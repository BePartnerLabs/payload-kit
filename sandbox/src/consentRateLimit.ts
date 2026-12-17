import { createRateLimiter } from '@be-partner-labs/payload-security'

// One visitor writes a few rows in a sitting (accept, reopen, save): lenient.
const isRateLimited = createRateLimiter({ windowMs: 60_000, max: 20 })

export const consentRateLimit = (req: { headers: Headers }) =>
  isRateLimited(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown')
