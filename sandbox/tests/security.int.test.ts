import config from '@payload-config'
import { REST_GET } from '@payloadcms/next/routes'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
  for (let i = 0; i < 3; i++) {
    await payload.create({ collection: 'pages', data: { title: `Cap ${i}`, slug: `cap-${i}` } })
  }
})

afterAll(async () => {
  await payload.destroy()
})

const get = (query: string) =>
  REST_GET(config)(new Request(`http://localhost/api/pages?${query}`), {
    params: Promise.resolve({ slug: ['pages'] }),
  })

describe('payload-security in a real Payload', () => {
  it('caps an anonymous REST read', async () => {
    const res = await get('limit=0&depth=10')
    const body = (await res.json()) as { limit: number }
    expect(res.status).toBe(200)
    expect(body.limit).toBe(100)
  })

  it('leaves Local API reads alone', async () => {
    const res = await payload.find({ collection: 'pages', limit: 500 })
    expect(res.limit).toBe(500)
  })
})
