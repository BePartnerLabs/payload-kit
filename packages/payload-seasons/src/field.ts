import type { ArrayField, Field } from 'payload'
import { storedDay, toDay } from './days.js'
import type { Seasons } from './defineSeasons.js'

type Labels = Record<string, string>

export type SeasonsFieldLabels = {
  seasons: Labels
  season: Labels
  description: Labels
  key: Labels
  from: Labels
  to: Labels
  toDescription: Labels
  active: Labels
  text: Labels
  link: Labels
  /** Error when the last day is before the first one. */
  invalidRange: string
}

export const DEFAULT_SEASONS_LABELS: SeasonsFieldLabels = {
  seasons: { en: 'Seasons', es: 'Temporadas' },
  season: { en: 'Season', es: 'Temporada' },
  description: {
    en: 'Only one shows at a time: if two overlap, the first of the list wins.',
    es: 'Se muestra una sola a la vez: si dos se cruzan, gana la primera de la lista.',
  },
  key: { en: 'Season', es: 'Temporada' },
  from: { en: 'From', es: 'Desde' },
  to: { en: 'To', es: 'Hasta' },
  toDescription: { en: 'This day is included.', es: 'Este día está incluido.' },
  active: { en: 'Active', es: 'Activa' },
  text: { en: 'Text', es: 'Texto' },
  link: { en: 'Link', es: 'Enlace' },
  invalidRange: 'The last day is before the first one.',
}

export type SeasonsFieldOptions = {
  /** Name of the field. Default `seasons`. */
  name?: string
  /** Labels and messages, merged over the English and Spanish defaults. */
  labels?: Partial<SeasonsFieldLabels>
  /** One text and link per language. Default false. */
  localized?: boolean
  /** Fields of the site for each season, after the package's. */
  fields?: Field[]
}

const normalize = ({ value }: { value?: unknown }) => {
  const day = toDay(value)
  return day ? storedDay(day) : value
}

/** The list of seasons, to add to a global of the site. */
export const seasonsField = (
  seasons: Seasons,
  { name = 'seasons', labels, localized = false, fields = [] }: SeasonsFieldOptions = {},
): ArrayField => {
  const l = { ...DEFAULT_SEASONS_LABELS, ...labels }
  // Payload leaves the year out of a day, and the same season comes back every year.
  const day = { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } as const
  return {
    name,
    type: 'array',
    label: l.seasons,
    labels: { singular: l.season, plural: l.seasons },
    admin: { description: l.description },
    defaultValue: seasons.initial,
    fields: [
      {
        name: 'key',
        type: 'select',
        label: l.key,
        required: true,
        options: Object.entries(seasons.keys).map(([value, label]) => ({ value, label })),
      },
      {
        type: 'row',
        fields: [
          {
            name: 'from',
            type: 'date',
            label: l.from,
            required: true,
            admin: { date: day },
            hooks: { beforeValidate: [normalize] },
          },
          {
            name: 'to',
            type: 'date',
            label: l.to,
            required: true,
            admin: { date: day, description: l.toDescription },
            hooks: { beforeValidate: [normalize] },
            // Replaces Payload's own check, so it also covers an empty or broken date.
            validate: (value, { req, siblingData }) => {
              const to = toDay(value)
              if (!to) return req.t('validation:required')
              const from = toDay((siblingData as { from?: unknown }).from)
              return !from || from <= to || l.invalidRange
            },
          },
        ],
      },
      { name: 'active', type: 'checkbox', label: l.active, defaultValue: true },
      { name: 'text', type: 'text', label: l.text, localized },
      { name: 'link', type: 'text', label: l.link, localized },
      ...fields,
    ],
  }
}
