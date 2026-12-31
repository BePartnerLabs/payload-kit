import type { DateField, RowField } from 'payload'
import { expect, it } from 'vitest'
import { defineSeasons, seasonsField } from './index.js'

it('shows the year of each date, to tell apart a season that repeats', () => {
  const field = seasonsField(defineSeasons({ keys: { winter: 'Winter' }, timeZone: 'UTC' }))
  const row = field.fields.find((f): f is RowField => f.type === 'row')
  const formats = ((row?.fields ?? []) as DateField[]).map((f) => [
    f.name,
    f.admin?.date?.displayFormat,
  ])
  expect(formats).toEqual([
    ['from', 'd MMM yyyy'],
    ['to', 'd MMM yyyy'],
  ])
})
