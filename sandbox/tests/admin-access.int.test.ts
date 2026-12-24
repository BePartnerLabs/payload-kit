import config from '@payload-config'
import { getPayload, type Payload, type PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Payload 4 no longer exports `TypedUser`.
type TypedUser = NonNullable<PayloadRequest['user']>

let payload: Payload
let admin: TypedUser
let customer: TypedUser

beforeAll(async () => {
  payload = await getPayload({ config })
  const data = { email: 'access@example.com', password: 'sandbox-only' }
  admin = {
    ...(await payload.create({ overrideAccess: true, collection: 'users', data })),
    collection: 'users',
  } as TypedUser
  customer = {
    ...(await payload.create({ overrideAccess: true, collection: 'customers', data })),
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

  it('redirects: anyone reads them, only an admin changes them', async () => {
    const collection = 'redirects'
    const where = { id: { equals: 0 } }
    const data = {
      from: '/access-test',
      to: { type: 'custom' as const, url: '/' },
      type: '301' as const,
    }
    for (const user of [null, customer]) {
      const denied = [
        payload.create({ collection, data, ...as(user) }),
        payload.update({ collection, where, data, ...as(user) }),
        payload.delete({ collection, where, ...as(user) }),
      ]
      for (const attempt of denied) await expect(attempt).rejects.toThrow(/not allowed/i)
      await expect(payload.find({ collection, ...as(user) })).resolves.toBeDefined()
    }
    const { id } = await payload.create({ collection, data, ...as(admin) })
    await expect(payload.delete({ collection, id, ...as(admin) })).resolves.toBeDefined()
  })

  it('the site texts global, with its versions', async () => {
    const slug = 'site-texts'
    for (const user of [null, customer]) {
      const denied = [
        payload.findGlobal({ slug, ...as(user) }),
        payload.findGlobalVersions({ slug, ...as(user) }),
        payload.updateGlobal({ slug, data: {}, ...as(user) }),
      ]
      for (const attempt of denied) await expect(attempt).rejects.toThrow(/not allowed/i)
    }
    await expect(payload.findGlobal({ slug, ...as(admin) })).resolves.toBeDefined()
    await expect(payload.findGlobalVersions({ slug, ...as(admin) })).resolves.toBeDefined()
    await expect(payload.updateGlobal({ slug, data: {}, ...as(admin) })).resolves.toBeDefined()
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
