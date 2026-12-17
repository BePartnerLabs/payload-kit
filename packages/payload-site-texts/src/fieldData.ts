import type { SiteTexts } from './defineSiteTexts.js'
import { resolveTabs, type SiteTextsTab } from './tabs.js'

/** Words of the admin field. `{max}` is replaced by the number. */
export type SiteTextsUiLabels = {
  editing: string
  search: string
  onlyChanged: string
  changed: string
  keep: string
  empty: string
  braces: string
  variables: string
  none: string
  length: string
}

export const DEFAULT_UI_LABELS: SiteTextsUiLabels = {
  editing: 'Editing',
  search: 'Search by text or key…',
  onlyChanged: 'Only changed',
  changed: 'changed',
  keep: 'Keep',
  empty: 'Nothing matches.',
  braces: 'The curly braces do not match.',
  variables: 'It must keep exactly these variables:',
  none: 'none',
  length: '{max} characters maximum.',
}

/**
 * What the admin field needs, serializable: it travels as `clientProps`.
 * Built on the server from the same definition the validation uses.
 */
export type SiteTextsFieldData = {
  defaultLocale: string
  tabs: SiteTextsTab[]
  sections: Record<string, string[]>
  /** The file's text per locale and key: the placeholder. */
  defaults: Record<string, Record<string, string>>
  /** Longest text per locale and key, or `false`. */
  limits: Record<string, Record<string, number | false>>
  /** Section titles per admin language. Default: the section key. */
  sectionLabels: Record<string, Record<string, string>>
  /** Field words per admin language, on top of the English defaults. */
  uiLabels: Record<string, Partial<SiteTextsUiLabels>>
}

export type SiteTextsFieldDataOptions = {
  tabs?: SiteTextsTab[]
  sectionLabels?: Record<string, Record<string, string>>
  uiLabels?: Record<string, Partial<SiteTextsUiLabels>>
}

export const siteTextsFieldData = (
  texts: SiteTexts,
  { tabs = [], sectionLabels = {}, uiLabels = {} }: SiteTextsFieldDataOptions = {},
): SiteTextsFieldData => {
  const pick = (record: Record<string, string>) =>
    Object.fromEntries(texts.keys.map((key) => [key, record[key] ?? '']))
  return {
    defaultLocale: texts.defaultLocale,
    tabs: resolveTabs(texts, tabs),
    sections: texts.sections,
    defaults: Object.fromEntries(
      texts.locales.map((locale) => [locale, pick(texts.defaults[locale] ?? {})]),
    ),
    limits: Object.fromEntries(
      texts.locales.map((locale) => [
        locale,
        Object.fromEntries(texts.keys.map((key) => [key, texts.limit(key, locale)])),
      ]),
    ),
    sectionLabels,
    uiLabels,
  }
}
