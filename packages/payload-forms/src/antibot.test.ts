import { describe, expect, it, vi } from 'vitest'
import { inspectEnvelope, normalizePhone, normalizeWebsite, verifyTurnstile } from './index.js'

describe('inspectEnvelope', () => {
  const now = 1_000_000
  it('a person: empty honeypot, took a while', () => {
    expect(inspectEnvelope({ honeypot: '', renderedAt: now - 10_000 }, { now })).toEqual({
      ok: true,
    })
    expect(inspectEnvelope({}, { now })).toEqual({ ok: true })
  })

  it('a bot: filled the hidden field, or faster than a person', () => {
    expect(inspectEnvelope({ honeypot: 'http://spam' }, { now })).toEqual({
      ok: false,
      reason: 'honeypot',
    })
    expect(inspectEnvelope({ renderedAt: now - 500 }, { now })).toEqual({
      ok: false,
      reason: 'too-fast',
    })
    expect(inspectEnvelope({ renderedAt: now - 500 }, { now, minFillMs: 100 })).toEqual({
      ok: true,
    })
  })
})

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe('verifyTurnstile', () => {
  it('asks Cloudflare with the secret, the token and the ip', async () => {
    const fetch = answer({ success: true })
    expect(await verifyTurnstile({ token: 't', secret: 's', ip: '1.2.3.4', fetch })).toBe(true)
    const [, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect(String(init.body)).toBe('secret=s&response=t&remoteip=1.2.3.4')
  })

  it('fails without a token or with a rejected one', async () => {
    expect(
      await verifyTurnstile({ token: '', secret: 's', fetch: answer({ success: true }) }),
    ).toBe(false)
    expect(
      await verifyTurnstile({ token: 't', secret: 's', fetch: answer({ success: false }) }),
    ).toBe(false)
  })

  it('passes, and says so, when Cloudflare cannot be reached', async () => {
    const onUnavailable = vi.fn()
    const down = vi.fn(async () => {
      throw new Error('network')
    }) as unknown as typeof fetch
    expect(await verifyTurnstile({ token: 't', secret: 's', fetch: down, onUnavailable })).toBe(
      true,
    )
    expect(
      await verifyTurnstile({ token: 't', secret: 's', fetch: answer({}, 500), onUnavailable }),
    ).toBe(true)
    expect(onUnavailable).toHaveBeenCalledTimes(2)
  })
})

describe('normalizers', () => {
  it('phones keep + and digits; websites get their scheme', () => {
    expect(normalizePhone('+56 9 (1234) 56+78')).toBe('+56912345678')
    expect(normalizePhone('9 1234 5678')).toBe('912345678')
    expect(normalizeWebsite('HTTP://x.cl')).toBe('HTTP://x.cl')
    expect(normalizeWebsite('x.cl')).toBe('https://x.cl')
    expect(normalizeWebsite('  ')).toBe('')
  })
})
