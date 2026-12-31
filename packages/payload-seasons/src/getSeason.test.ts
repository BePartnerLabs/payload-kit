import { describe, expect, it } from 'vitest'
import { dayIn, toDay } from './days.js'
import { defineSeasons, getSeason, seasonWindows } from './index.js'

const seasons = defineSeasons({
  keys: { valentines: "Valentine's Day", winter: 'Winter', newyear: 'New Year' },
  timeZone: 'America/Santiago',
})
const row = (key: string, from: string, to: string, active = true) => ({
  key,
  from: `${from}T12:00:00.000Z`,
  to: `${to}T12:00:00.000Z`,
  active,
})
const at = (rows: Parameters<typeof getSeason>[1], date: string) =>
  getSeason(seasons, rows, new Date(date))?.key ?? null

describe('getSeason', () => {
  const february = [row('valentines', '2027-02-01', '2027-02-14')]

  it('starts and ends at local midnight, both days included', () => {
    // Santiago is UTC-3 in February.
    expect(at(february, '2027-02-01T02:59:59Z')).toBeNull()
    expect(at(february, '2027-02-01T03:00:00Z')).toBe('valentines')
    expect(at(february, '2027-02-15T02:59:59Z')).toBe('valentines')
    expect(at(february, '2027-02-15T03:00:00Z')).toBeNull()
  })

  it('follows the clock changes', () => {
    // Back to UTC-4 when April 3 ends: 23:00 to 24:00 happens twice.
    const april = [row('winter', '2027-04-04', '2027-04-04')]
    expect(at(april, '2027-04-04T03:30:00Z')).toBeNull()
    expect(at(april, '2027-04-04T04:00:00Z')).toBe('winter')
    expect(at(april, '2027-04-05T03:59:59Z')).toBe('winter')
    expect(at(april, '2027-04-05T04:00:00Z')).toBeNull()
    // To UTC-3 when September 4 ends: midnight doesn't exist, the day starts at 01:00.
    const september = [row('winter', '2027-09-05', '2027-09-05')]
    expect(at(september, '2027-09-05T03:59:59Z')).toBeNull()
    expect(at(september, '2027-09-05T04:00:00Z')).toBe('winter')
    expect(at(september, '2027-09-06T02:59:59Z')).toBe('winter')
    expect(at(september, '2027-09-06T03:00:00Z')).toBeNull()
  })

  it('crosses the year', () => {
    const rows = [row('newyear', '2027-12-26', '2028-01-06')]
    expect(at(rows, '2027-12-31T15:00:00Z')).toBe('newyear')
    expect(at(rows, '2028-01-01T15:00:00Z')).toBe('newyear')
    expect(at(rows, '2028-01-07T15:00:00Z')).toBeNull()
    expect(at(rows, '2027-01-01T15:00:00Z')).toBeNull()
  })

  it('takes the first of the list when two overlap, skipping the inactive ones', () => {
    const winter = row('winter', '2027-02-10', '2027-02-20')
    expect(at([winter, ...february], '2027-02-12T15:00:00Z')).toBe('winter')
    expect(at([...february, winter], '2027-02-12T15:00:00Z')).toBe('valentines')
    expect(at([{ ...winter, active: false }, ...february], '2027-02-12T15:00:00Z')).toBe(
      'valentines',
    )
  })

  it('returns the row with its own fields, also for a key that repeats every year', () => {
    const rows = [
      { ...row('valentines', '2027-02-01', '2027-02-14'), text: '2027' },
      { ...row('valentines', '2028-02-01', '2028-02-14'), text: '2028' },
    ]
    expect(getSeason(seasons, rows, new Date('2028-02-10T15:00:00Z'))?.text).toBe('2028')
  })

  it('ignores missing lists, unknown keys and rows without their dates', () => {
    expect(at(null, '2027-02-12T15:00:00Z')).toBeNull()
    expect(at(undefined, '2027-02-12T15:00:00Z')).toBeNull()
    const broken = [
      row('halloween', '2027-02-01', '2027-02-14'),
      row('toString', '2027-02-01', '2027-02-14'),
      { key: 'winter', from: null, to: '2027-02-14' },
    ]
    expect(at(broken, '2027-02-12T15:00:00Z')).toBeNull()
    expect(seasonWindows(seasons, broken)).toEqual([])
  })
})

describe('days', () => {
  it('only takes real days', () => {
    expect(toDay('2028-02-29')).toBe('2028-02-29')
    for (const wrong of ['2027-02-29', '2027-02-30', '2027-13-01', '14/02/2027', '', null, 5]) {
      expect(toDay(wrong), String(wrong)).toBeNull()
    }
    expect(toDay(new Date(Number.NaN))).toBeNull()
  })

  it('gives the day of each time zone', () => {
    const date = new Date('2027-01-01T02:00:00Z')
    expect(dayIn(date, 'America/Santiago')).toBe('2026-12-31')
    expect(dayIn(date, 'Asia/Tokyo')).toBe('2027-01-01')
  })
})

describe('defineSeasons', () => {
  const keys = { winter: 'Winter' }
  const timeZone = 'America/Santiago'

  it('keeps the initial calendar as the field stores it', () => {
    const { initial } = defineSeasons({
      keys,
      timeZone,
      initial: [{ key: 'winter', from: '2027-06-01', to: '2027-06-30', text: 'Hi' }],
    })
    expect(initial).toEqual([
      {
        key: 'winter',
        from: '2027-06-01T12:00:00.000Z',
        to: '2027-06-30T12:00:00.000Z',
        active: true,
        text: 'Hi',
      },
    ])
  })

  it('fails at startup with a wrong config', () => {
    expect(() => defineSeasons({ keys: {}, timeZone })).toThrow('empty')
    expect(() => defineSeasons({ keys: { 'My Season': 'x' }, timeZone })).toThrow('valid key')
    expect(() => defineSeasons({ keys, timeZone: 'Chile/Nowhere' })).toThrow('time zone')
    const initial = (from: string, to: string, key = 'winter') =>
      defineSeasons({ keys, timeZone, initial: [{ key: key as 'winter', from, to }] })
    expect(() => initial('2027-06-01', '2027-06-30', 'summer')).toThrow('not in the keys')
    expect(() => initial('2027-06-30', '2027-06-01')).toThrow('wrong dates')
    expect(() => initial('2027-06-31', '2027-07-01')).toThrow('wrong dates')
  })
})
