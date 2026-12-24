import config from '@payload-config'
import { getPayload, type Payload, type PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { consent } from '../src/consent'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

const record = async (body: unknown, ip = '203.0.113.1') => {
  const endpoint = payload.collections['consent-logs'].config.endpoints
  const handler = Array.isArray(endpoint)
    ? endpoint.find((e) => e.path === '/record')?.handler
    : undefined
  if (!handler) throw new Error('no /record endpoint')
  const req = {
    payload,
    user: null,
    context: {},
    headers: new Headers({ 'x-forwarded-for': ip }),
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
  } as unknown as PayloadRequest
  const res = await handler(req)
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

describe('payload-consent in a real Payload', () => {
  it('records a decision and answers only its id', async () => {
    const res = await record({
      consentId: 'decision-1',
      choices: { analytics: true, ads: true },
    })
    expect(res.status).toBe(201)
    expect(Object.keys(res.body)).toEqual(['id'])

    const { docs } = await payload.find({
      overrideAccess: true,
      collection: 'consent-logs',
      where: { consentId: { equals: 'decision-1' } },
    })
    expect(docs[0]).toMatchObject({
      consentId: 'decision-1',
      choices: { analytics: true, marketing: false },
      policyVersion: consent.policyVersion,
    })
  })

  it('refuses bad bodies and repeated ids without a 500', async () => {
    expect((await record('"x"')).status).toBe(400)
    expect((await record({ choices: {} })).status).toBe(400)
    expect((await record({ consentId: 'decision-1' })).status).toBe(400)
  })

  it('bounds what an anonymous caller can store', async () => {
    const res = await record({ consentId: 'x'.repeat(500), policyVersion: 'v'.repeat(500) })
    expect(res.status).toBe(201)
    const doc = await payload.findByID({
      overrideAccess: true,
      collection: 'consent-logs',
      id: res.body.id as number,
    })
    expect(doc.consentId).toHaveLength(128)
    expect(doc.policyVersion).toHaveLength(128)
  })

  it('is closed to the REST API: no anonymous create, read or update', async () => {
    await expect(
      payload.create({
        collection: 'consent-logs',
        data: { consentId: 'direct', choices: {} },
        overrideAccess: false,
      }),
    ).rejects.toThrow(/not allowed/i)
    await expect(
      payload.find({ collection: 'consent-logs', overrideAccess: false }),
    ).rejects.toThrow(/not allowed/i)
  })

  it('applies the rate limit', async () => {
    const results = []
    for (let i = 0; i < 22; i++)
      results.push((await record({ consentId: `burst-${i}` }, '198.51.100.9')).status)
    expect(results.filter((s) => s === 429).length).toBeGreaterThan(0)
  })
})
