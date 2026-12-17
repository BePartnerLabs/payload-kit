import { describe, expect, it } from 'vitest'
import { defineConsent, hasConsent, newConsentId } from './defineConsent.js'

const consent = defineConsent({ categories: ['analytics', 'marketing'], policyVersion: '2026-12' })
const raw = (value: unknown) => encodeURIComponent(JSON.stringify(value))

describe('defineConsent', () => {
  it('round-trips a decision through the cookie value', () => {
    const state = consent.decide({ analytics: true }, 'abc')
    expect(state).toMatchObject({
      id: 'abc',
      version: '2026-12',
      choices: { analytics: true, marketing: false },
    })
    expect(consent.parse(consent.serialize(state))).toEqual(state)
  })

  it('drops unknown categories and treats anything but true as no', () => {
    const state = consent.decide({
      analytics: true,
      ads: true,
      marketing: 'yes' as unknown as boolean,
    })
    expect(state.choices).toEqual({ analytics: true, marketing: false })
  })

  it('ignores missing, malformed or incomplete cookies', () => {
    expect(consent.parse(undefined)).toBeNull()
    expect(consent.parse('%E0%A4%A')).toBeNull()
    expect(consent.parse(raw('x'))).toBeNull()
    expect(consent.parse(raw({ id: 'a', choices: {}, version: '2026-12' }))).toBeNull()
    expect(consent.parse(raw({ id: 'a', at: 'now', version: '2026-12' }))).toBeNull()
  })

  it('asks again when the policy version changes', () => {
    const old = { id: 'a', at: 'now', version: '2025-01', choices: { analytics: true } }
    expect(consent.parse(raw(old))).toBeNull()
    expect(consent.parse(raw({ ...old, version: undefined }))).toBeNull()
    const noVersion = defineConsent({ categories: ['analytics'] })
    expect(
      noVersion.parse(raw({ id: 'a', at: 'now', choices: { analytics: true } })),
    ).not.toBeNull()
    expect(noVersion.parse(raw(old))).toBeNull()
  })

  it('builds the document.cookie assignment', () => {
    const c = defineConsent({ categories: ['analytics'], cookieName: 'site_consent', maxAge: 60 })
    const state = c.decide({ analytics: true }, 'abc')
    expect(c.cookie(state)).toBe(
      `site_consent=${c.serialize(state)}; path=/; max-age=60; SameSite=Lax`,
    )
    expect(c.cookie(state, { secure: true })).toMatch(/; Secure$/)
  })

  it('answers no without a decision', () => {
    expect(hasConsent(null, 'analytics')).toBe(false)
    expect(hasConsent(consent.decide({ analytics: true }), 'analytics')).toBe(true)
  })

  it('needs a category and makes distinct ids', () => {
    expect(() => defineConsent({ categories: [] })).toThrow()
    expect(newConsentId()).not.toBe(newConsentId())
  })
})
