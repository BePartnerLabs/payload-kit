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

  it('gives the private file URL only to a user who can read the record', async () => {
    const doc = await payload.create({
      collection: 'submissions',
      data: { attachmentKey: 'forms/abc.png' },
    })
    await payload.create({
      collection: 'users',
      data: { email: 'admin@sandbox.test', password: 'sandbox-pass' },
    })
    const { token } = await payload.login({
      collection: 'users',
      data: { email: 'admin@sandbox.test', password: 'sandbox-pass' },
    })
    const fileUrl = (headers: Record<string, string> = {}) =>
      REST_GET(config)(
        new Request(`http://localhost/api/submissions/${doc.id}/file-url`, { headers }),
        { params: Promise.resolve({ slug: ['submissions', String(doc.id), 'file-url'] }) },
      )

    expect((await fileUrl()).status).toBe(401)

    const res = await fileUrl({ Authorization: `JWT ${token}` })
    const { url } = (await res.json()) as { url: string }
    expect(res.status).toBe(200)
    expect(new URL(url).pathname).toBe('/private-uploads/forms/abc.png')
  })

  it('leaves Local API reads alone', async () => {
    const res = await payload.find({ collection: 'pages', limit: 500 })
    expect(res.limit).toBe(500)
  })
})
