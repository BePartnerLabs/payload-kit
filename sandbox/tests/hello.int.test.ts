import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-hello in a real Payload', () => {
  it('adds the hello field with its default value', async () => {
    const page = await payload.create({
      overrideAccess: true,
      collection: 'pages',
      data: { title: 'Home', slug: 'home' },
    })

    expect(page.hello).toBe('Hello from payload-kit')
  })
})
