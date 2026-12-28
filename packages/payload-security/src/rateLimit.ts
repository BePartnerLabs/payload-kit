export type RateLimit = {
  /** Window length in milliseconds. */
  windowMs: number
  /** Requests allowed per key inside the window. */
  max: number
}

/**
 * In-memory sliding-window rate limiter, one per route handler.
 *
 * **A backstop, not a defence.** State lives in the process: a cold start or
 * deploy wipes it, and several instances or regions each keep their own count
 * (the effective limit is `max × instances`). By the time it answers, the
 * function already ran and was billed. The real limit belongs in the platform
 * firewall (e.g. Vercel WAF); this keeps working in preview, locally, and if a
 * firewall rule is removed.
 *
 * Give each route its own limiter: a consent log is called several times by
 * one visitor, a form is sent once. One shared number is either too loose for
 * the form or too tight for the consent banner.
 */
export const createRateLimiter = ({ windowMs, max }: RateLimit) => {
  const log = new Map<string, number[]>()
  let lastSweep = 0

  return function isRateLimited(key: string): boolean {
    const now = Date.now()

    // Keys are client-controlled: without eviction every address ever seen
    // stays resident. Sweeping once per window keeps memory proportional to
    // active callers.
    if (now - lastSweep >= windowMs) {
      for (const [k, times] of log) {
        if (times.every((t) => now - t >= windowMs)) log.delete(k)
      }
      lastSweep = now
    }

    const times = (log.get(key) ?? []).filter((t) => now - t < windowMs)
    // Denied requests count too: a client that keeps hammering stays blocked
    // until it backs off, instead of getting a steady trickle through.
    times.push(now)
    log.set(key, times)
    return times.length > max
  }
}

/**
 * The client address from a proxy header (default `x-forwarded-for`, first
 * entry). Only trustworthy behind a proxy that sets it, like Vercel. Takes any
 * request with `headers`: a `Request`, a `NextRequest` or a `PayloadRequest`.
 */
export const getClientIp = (
  req: { headers: Pick<Headers, 'get'> },
  options: { header?: string } = {},
): string => {
  const value = req.headers.get(options.header ?? 'x-forwarded-for')
  return value?.split(',')[0]?.trim() || 'unknown'
}
