import config from '@payload-config'
import { getPayload, type Payload, type TypedUser } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
let admin: TypedUser
let customer: TypedUser

beforeAll(async () => {
  payload = await getPayload({ config })
  const data = { email: 'access@example.com', password: 'sandbox-only' }
  admin = {
    ...(await payload.create({ collection: 'users', data })),
    collection: 'users',
  } as TypedUser
  customer = {
    ...(await payload.create({ collection: 'customers', data })),
    collection: 'customers',
  } as TypedUser
})

afterAll(async () => {
  await payload.destroy()
})

describe('default access: a session is not enough, it takes an admin', () => {
  const as = (user: TypedUser | null) => ({ user, overrideAccess: false as const })

  it.each(['forms', 'form-submissions', 'consent-logs'] as const)('%s', async (collection) => {
    const where = { id: { equals: 0 } }
    for (const user of [null, customer]) {
      await expect(payload.find({ collection, ...as(user) })).rejects.toThrow(/not allowed/i)
      await expect(payload.delete({ collection, where, ...as(user) })).rejects.toThrow(
        /not allowed/i,
      )
    }
    await expect(payload.find({ collection, ...as(admin) })).resolves.toBeDefined()
    await expect(payload.delete({ collection, where, ...as(admin) })).resolves.toBeDefined()
  })

  it('forms: a customer cannot create one', async () => {
    const data = {
      title: 'Mine',
      confirmationType: 'redirect' as const,
      redirect: { url: '/' },
    }
    await expect(payload.create({ collection: 'forms', data, ...as(customer) })).rejects.toThrow(
      /not allowed/i,
    )
    await expect(payload.create({ collection: 'forms', data, ...as(admin) })).resolves.toBeDefined()
  })

  it('the analytics global', async () => {
    const slug = 'analytics'
    const data = { ga4MeasurementId: 'G-ABC1234567' }
    for (const user of [null, customer]) {
      await expect(payload.findGlobal({ slug, ...as(user) })).rejects.toThrow(/not allowed/i)
      await expect(payload.updateGlobal({ slug, data, ...as(user) })).rejects.toThrow(
        /not allowed/i,
      )
    }
    await expect(payload.findGlobal({ slug, ...as(admin) })).resolves.toBeDefined()
    await expect(payload.updateGlobal({ slug, data, ...as(admin) })).resolves.toMatchObject(data)
  })
})
