import { describe, expect, it, vi } from 'vitest'
import { defineConsent } from '../defineConsent.js'

const jar = new Map<string, string>()
vi.mock('next/headers.js', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
  }),
}))

const { getConsent } = await import('./getConsent.js')
const consent = defineConsent({ categories: ['analytics'], cookieName: 'c' })

describe('getConsent', () => {
  it('reads the decision from the request cookie', async () => {
    expect(await getConsent(consent)).toBeNull()
    const state = consent.decide({ analytics: true }, 'abc')
    jar.set('c', consent.serialize(state))
    expect(await getConsent(consent)).toEqual(state)
  })
})
