/** What the browser adds to a submission to tell a person from a script. Never part of the form. */
export interface Envelope {
  /** A hidden field people never see; a bot fills it. */
  honeypot?: unknown
  /** When the form was rendered (ms since epoch). */
  renderedAt?: unknown
}

export type EnvelopeVerdict = { ok: true } | { ok: false; reason: 'honeypot' | 'too-fast' }

export interface EnvelopeOptions {
  /** Faster than this is a script, not a person. Default: 3000 ms. */
  minFillMs?: number
  /** For tests. */
  now?: number
}

/**
 * The cheap checks, before touching the database. When one fails, answer as if
 * it worked (and store nothing): a bot that learns which signal caught it adapts.
 */
export function inspectEnvelope(
  envelope: Envelope,
  options: EnvelopeOptions = {},
): EnvelopeVerdict {
  if (typeof envelope.honeypot === 'string' ? envelope.honeypot.trim() : envelope.honeypot) {
    return { ok: false, reason: 'honeypot' }
  }
  const renderedAt = envelope.renderedAt
  const now = options.now ?? Date.now()
  if (typeof renderedAt === 'number' && now - renderedAt < (options.minFillMs ?? 3000)) {
    return { ok: false, reason: 'too-fast' }
  }
  return { ok: true }
}

export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export interface TurnstileOptions {
  token: string | undefined | null
  /** The widget's secret key, from the site's config. Never read from the environment here. */
  secret: string
  /** The visitor's IP, optional. */
  ip?: string
  timeoutMs?: number
  /** Called when Cloudflare can't be reached; the check then passes (see below). */
  onUnavailable?: (error: unknown) => void
  fetch?: typeof fetch
}

/**
 * Cloudflare Turnstile, on the server. No token or a rejected token fails. If
 * Cloudflare can't be reached it passes and calls `onUnavailable`: an outage
 * there shouldn't take every form of the site down (the honeypot, the timing
 * and the rate limit still apply).
 */
export async function verifyTurnstile(options: TurnstileOptions): Promise<boolean> {
  if (!options.token) return false
  const body = new URLSearchParams({ secret: options.secret, response: options.token })
  if (options.ip) body.set('remoteip', options.ip)
  try {
    const response = await (options.fetch ?? fetch)(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(options.timeoutMs ?? 5000),
    })
    if (!response.ok) throw new Error(`siteverify answered ${response.status}`)
    const result = (await response.json()) as { success?: unknown }
    return result.success === true
  } catch (error) {
    options.onUnavailable?.(error)
    return true
  }
}
