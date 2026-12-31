import { getSeason } from '@be-partner-labs/payload-seasons'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { seasons } from '../src/seasons'

let payload: Payload
const read = () => payload.findGlobal({ slug: 'site-settings', overrideAccess: true })
type Row = NonNullable<Awaited<ReturnType<typeof read>>['seasons']>[number]
const save = (rows: Row[]) =>
  payload.updateGlobal({
    slug: 'site-settings',
    overrideAccess: true,
    data: { seasons: rows },
  })

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-seasons in a real Payload', () => {
  it('a new global starts with the initial calendar', async () => {
    const { seasons: rows } = await read()
    expect(rows?.map(({ key, active }) => [key, active])).toEqual([
      ['valentines', true],
      ['christmas', false],
    ])
    expect(getSeason(seasons, rows, new Date('2027-02-14T15:00:00Z'))?.text).toBe('Free shipping')
    expect(getSeason(seasons, rows, new Date('2027-12-24T15:00:00Z'))).toBeNull()
  })

  it('a global saved before keeps its own list, also an empty one', async () => {
    await save([])
    expect((await read()).seasons).toEqual([])
  })

  it('writes the initial calendar in an existing global', async () => {
    await save(seasons.initial)
    expect((await read()).seasons).toHaveLength(2)
  })

  it('keeps the day that was written, at noon UTC', async () => {
    await save([{ key: 'christmas', from: '2027-12-01', to: '2027-12-25T23:30:00-03:00' }])
    expect((await read()).seasons?.[0]).toMatchObject({
      from: '2027-12-01T12:00:00.000Z',
      to: '2027-12-25T12:00:00.000Z',
      active: true,
    })
  })

  it('refuses wrong dates and unknown keys', async () => {
    const refuses = async (row: Row, path: string) =>
      expect(save([row])).rejects.toMatchObject({ data: { errors: [{ path }] } })
    await refuses({ key: 'christmas', from: '2027-12-25', to: '2027-12-01' }, 'seasons.0.to')
    await refuses({ key: 'christmas', from: '2027-12-01', to: '' }, 'seasons.0.to')
    await refuses(
      { key: 'halloween' as 'christmas', from: '2027-10-01', to: '2027-10-31' },
      'seasons.0.key',
    )
  })
})
