import { getAnalyticsIds } from '@be-partner-labs/payload-analytics'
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

describe('payload-analytics in a real Payload', () => {
  it('nothing is measured before the ids are set', async () => {
    expect(await getAnalyticsIds(payload)).toEqual({})
  })

  it('saves the ids without the spaces of a paste and reads them on the server', async () => {
    await payload.updateGlobal({
      overrideAccess: true,
      slug: 'analytics',
      data: { ga4MeasurementId: ' G-ABC1234567\n', metaPixelId: '123456789012345' },
    })
    expect(await getAnalyticsIds(payload)).toEqual({
      ga4: 'G-ABC1234567',
      metaPixel: '123456789012345',
    })
  })

  it('refuses something that is not an id', async () => {
    await expect(
      payload.updateGlobal({
        overrideAccess: true,
        slug: 'analytics',
        data: { metaPixelId: 'EAAB-token' },
      }),
    ).rejects.toMatchObject({ data: { errors: [{ path: 'metaPixelId' }] } })
  })

  it('stays closed to the API', async () => {
    await expect(payload.findGlobal({ slug: 'analytics', overrideAccess: false })).rejects.toThrow()
  })

  it('never throws for a global that is not there', async () => {
    expect(await getAnalyticsIds(payload, { global: 'missing' })).toEqual({})
  })
})
