import type { SiteTextsFieldData, SiteTextsUiLabels } from '../fieldData.js'
import { DEFAULT_UI_LABELS } from '../fieldData.js'
import {
  messageVariables,
  type SiteTextOverrides,
  type SiteTextProblem,
  textProblem,
} from '../messages.js'

// Framework-free logic of the admin field, so a custom field can reuse it.

/** A label in the admin language: a string, or one per language with English and then any as fallback. */
export const pickLabel = (label: string | Record<string, string>, language: string): string =>
  typeof label === 'string' ? label : (label[language] ?? label.en ?? Object.values(label)[0] ?? '')

export const uiLabels = (data: SiteTextsFieldData, language: string): SiteTextsUiLabels => ({
  ...DEFAULT_UI_LABELS,
  ...data.uiLabels[language],
})

/** The locale being edited, or the default one. */
export const editingLocale = (data: SiteTextsFieldData, code: unknown): string =>
  typeof code === 'string' && data.defaults[code] ? code : data.defaultLocale

/** Typing a text sets that key; emptying it removes the key (back to the file's text). */
export const setOverride = (
  overrides: SiteTextOverrides,
  key: string,
  text: string,
): SiteTextOverrides => {
  const next = { ...overrides }
  if (text === '') delete next[key]
  else next[key] = text
  return next
}

export const fieldProblem = (
  data: SiteTextsFieldData,
  locale: string,
  key: string,
  value: string,
): SiteTextProblem | null =>
  value.trim() === ''
    ? null
    : textProblem(
        data.defaults[locale]?.[key] ?? '',
        value.trim(),
        data.limits[locale]?.[key] ?? false,
      )

export const describeProblem = (problem: SiteTextProblem, labels: SiteTextsUiLabels): string => {
  if (problem.type === 'braces') return labels.braces
  if (problem.type === 'length') return labels.length.replace('{max}', String(problem.max))
  const names = problem.expected.map((name) => `{${name}}`).join(', ') || labels.none
  return `${labels.variables} ${names}`
}

export const variablesOf = (data: SiteTextsFieldData, locale: string, key: string): string[] =>
  messageVariables(data.defaults[locale]?.[key] ?? '') ?? []

export type VisibleSection = { section: string; keys: string[] }

/**
 * Sections and keys to show. Searching or "only changed" looks across every
 * tab: whoever looks for a label doesn't know which tab it is in.
 */
export const visibleSections = (
  data: SiteTextsFieldData,
  {
    tab,
    query,
    onlyChanged,
    overrides,
    locale,
  }: {
    tab: string
    query: string
    onlyChanged: boolean
    overrides: SiteTextOverrides
    locale: string
  },
): VisibleSection[] => {
  const needle = query.trim().toLowerCase()
  const acrossTabs = needle !== '' || onlyChanged
  const sections = acrossTabs
    ? data.tabs.flatMap((item) => item.sections)
    : ((data.tabs.find((item) => item.id === tab) ?? data.tabs[0])?.sections ?? [])
  const defaults = data.defaults[locale] ?? {}

  const visible = (key: string) =>
    (!onlyChanged || key in overrides) &&
    (needle === '' ||
      key.toLowerCase().includes(needle) ||
      (defaults[key] ?? '').toLowerCase().includes(needle) ||
      (overrides[key] ?? '').toLowerCase().includes(needle))

  return sections
    .map((section) => ({ section, keys: (data.sections[section] ?? []).filter(visible) }))
    .filter(({ keys }) => keys.length > 0)
}

export const changedCount = (
  data: SiteTextsFieldData,
  sections: string[],
  overrides: SiteTextOverrides,
): number =>
  sections.flatMap((section) => data.sections[section] ?? []).filter((key) => key in overrides)
    .length
