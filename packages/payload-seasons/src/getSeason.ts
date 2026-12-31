import { dayIn, toDay } from './days.js'
import type { SeasonRow, Seasons } from './defineSeasons.js'

/** What the page needs to know of a season: no texts, links or inactive ones. */
export type SeasonWindow = { key: string; from: string; to: string }

const toWindow = (seasons: Seasons, row: SeasonRow): SeasonWindow | null => {
  const from = toDay(row.from)
  const to = toDay(row.to)
  // A key the site no longer has, or a row without its dates, doesn't count.
  if (!row.key || !Object.hasOwn(seasons.keys, row.key)) return null
  return row.active !== false && from && to ? { key: row.key, from, to } : null
}

/** The active seasons of the list, in its order, with their days. */
export const seasonWindows = (
  seasons: Seasons,
  rows: readonly SeasonRow[] | null | undefined,
): SeasonWindow[] => (rows ?? []).flatMap((row) => toWindow(seasons, row) ?? [])

/**
 * The season of a date: the first active one of the list whose days, both inclusive,
 * hold the local day. Returns the row as it came, with the site's own fields.
 */
export const getSeason = <Row extends SeasonRow>(
  seasons: Seasons,
  rows: readonly Row[] | null | undefined,
  date: Date = new Date(),
): Row | null => {
  const today = dayIn(date, seasons.timeZone)
  return (
    rows?.find((row) => {
      const window = toWindow(seasons, row)
      return window !== null && window.from <= today && today <= window.to
    }) ?? null
  )
}
