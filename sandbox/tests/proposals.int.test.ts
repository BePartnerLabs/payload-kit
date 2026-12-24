import { defineProposals } from '@be-partner-labs/payload-proposals'
import { getProposalsMenu, verifyProposalSession } from '@be-partner-labs/payload-proposals/next'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation.js', () => ({ notFound: () => {} }))

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

const cookie = (token: string) => new Headers({ cookie: `payload-token=${token}` })

describe('payload-proposals in a real Payload', () => {
  it('accepts a real admin session and refuses a forged or missing one', async () => {
    const email = 'proposals-reviewer@example.com'
    const password = 'sandbox-only-password'
    await payload.create({ overrideAccess: true, collection: 'users', data: { email, password } })
    const { token } = await payload.login({ collection: 'users', data: { email, password } })

    expect(await verifyProposalSession(payload, cookie(token ?? ''))).toBe(true)
    expect(await verifyProposalSession(payload, cookie('not-a-jwt'))).toBe(false)
    expect(await verifyProposalSession(payload, new Headers())).toBe(false)

    const proposals = defineProposals({
      proposals: [{ id: 'home-b', name: 'Home B', matches: '/', example: '/' }],
    })
    const withProposal = new Headers({ cookie: `payload-token=${token}; proposal=home-b` })
    expect(await getProposalsMenu(proposals, payload, withProposal)).toEqual({
      items: [{ id: 'home-b', name: 'Home B', href: '/?proposal=home-b' }],
      current: 'home-b',
      offHref: '?proposal=off',
    })
    expect(await getProposalsMenu(proposals, payload, cookie('not-a-jwt'))).toBeNull()
  })
})
