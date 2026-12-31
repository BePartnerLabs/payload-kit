import { storedDay, toDay } from './days.js'

/** A season as the admin stores it. The site's generated types fit. */
export type SeasonRow = {
  key?: string | null
  from?: string | null
  to?: string | null
  active?: boolean | null
}

export type InitialSeason<K extends string = string> = {
  key: K
  /** First day, `YYYY-MM-DD`. */
  from: string
  /** Last day, inclusive. */
  to: string
  /** Default true. */
  active?: boolean
  text?: string
  link?: string
}

export type SeasonsOptions<K extends string> = {
  /** The seasons the site has a look for: key and its label in the admin. */
  keys: Record<K, string | Record<string, string>>
  /** IANA time zone that decides which day it is, e.g. `America/Santiago`. */
  timeZone: string
  /** Calendar a new global starts with. */
  initial?: InitialSeason<NoInfer<K>>[]
}

export type Seasons<K extends string = string> = {
  keys: Record<K, string | Record<string, string>>
  timeZone: string
  /** The initial calendar as the field stores it, e.g. to write it in a migration. */
  initial: (InitialSeason<K> & { active: boolean })[]
}

const KEY = /^[a-z][a-z0-9-]*$/

/** Checks the site's seasons at startup. */
export const defineSeasons = <const K extends string>({
  keys,
  timeZone,
  initial = [],
}: SeasonsOptions<K>): Seasons<K> => {
  const names = Object.keys(keys)
  if (names.length === 0) throw new Error('defineSeasons: `keys` is empty')
  for (const key of names) {
    if (!KEY.test(key)) {
      throw new Error(`defineSeasons: "${key}" is not a valid key (lowercase, digits and dashes)`)
    }
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
  } catch {
    throw new Error(`defineSeasons: "${timeZone}" is not an IANA time zone`)
  }
  return {
    keys,
    timeZone,
    initial: initial.map((season) => {
      const from = toDay(season.from)
      const to = toDay(season.to)
      if (!Object.hasOwn(keys, season.key)) {
        throw new Error(`defineSeasons: "${season.key}" is not in the keys`)
      }
      if (!from || !to || to < from) {
        throw new Error(
          `defineSeasons: wrong dates for "${season.key}" (${season.from} to ${season.to})`,
        )
      }
      return { ...season, active: season.active ?? true, from: storedDay(from), to: storedDay(to) }
    }),
  }
}
