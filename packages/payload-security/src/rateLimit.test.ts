import type { PayloadRequest } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRateLimiter, getClientIp } from './rateLimit.js'

describe('createRateLimiter', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('allows up to max per window, per key', () => {
    const limited = createRateLimiter({ windowMs: 1000, max: 2 })
    expect(limited('a')).toBe(false)
    expect(limited('a')).toBe(false)
    expect(limited('a')).toBe(true)
    expect(limited('b')).toBe(false)
  })

  it('lets a key through again once the window passes', () => {
    const limited = createRateLimiter({ windowMs: 1000, max: 1 })
    limited('a')
    expect(limited('a')).toBe(true)
    vi.advanceTimersByTime(1001)
    expect(limited('a')).toBe(false)
  })

  it('keeps a client that keeps hammering blocked', () => {
    const limited = createRateLimiter({ windowMs: 1000, max: 1 })
    limited('a')
    for (let i = 0; i < 5; i++) {
      vi.advanceTimersByTime(500)
      expect(limited('a')).toBe(true)
    }
  })
})

describe('getClientIp', () => {
  const req = (headers: Record<string, string>) => new Request('https://x.test', { headers })

  it('takes the first x-forwarded-for entry', () => {
    expect(getClientIp(req({ 'x-forwarded-for': '1.1.1.1, 10.0.0.1' }))).toBe('1.1.1.1')
  })

  it('reads another header when asked, and falls back to unknown', () => {
    expect(
      getClientIp(req({ 'cf-connecting-ip': '2.2.2.2' }), { header: 'cf-connecting-ip' }),
    ).toBe('2.2.2.2')
    expect(getClientIp(req({}))).toBe('unknown')
  })

  it('takes a PayloadRequest without a cast', () => {
    const fromPayload = (r: PayloadRequest) => getClientIp(r)
    const headers = new Headers({ 'x-forwarded-for': '3.3.3.3' })
    expect(fromPayload({ headers } as PayloadRequest)).toBe('3.3.3.3')
  })
})
