import {
  flattenMessages,
  type MessageTree,
  mergeMessages,
  messageVariables,
  type SiteTextOverrides,
} from './messages.js'

export type SiteTextProblem =
  | { type: 'braces' }
  | { type: 'variables'; expected: string[] }
  | { type: 'length'; max: number }

export type DefineSiteTextsOptions<L extends string> = {
  /** The site's messages files, by locale. They stay the source: the global only stores changes. */
  messages: Record<L, MessageTree>
  /** Locale whose keys define what exists. Default: the first one in `messages`. */
  defaultLocale?: L
  /** What editors never see: whole top-level sections, and single keys. */
  exclude?: {
    sections?: string[]
    keys?: RegExp | ((key: string) => boolean)
  }
  /** Longest text allowed for a key; `false` for no limit. Default: twice the original, at least 60. */
  maxLength?: (original: string, key: string) => number | false
}

export type SiteTexts<L extends string = string> = {
  locales: L[]
  defaultLocale: L
  /** The file's text per locale and key: the original, and the placeholder in the admin. */
  defaults: Record<L, Record<string, string>>
  /** Editable keys, in file order. */
  keys: string[]
  /** Editable keys grouped by top-level section. */
  sections: Record<string, string[]>
  isEditable: (key: string) => boolean
  /** A locale the texts know, or the default one. */
  resolveLocale: (locale: unknown) => L
  /** Why a text can't be saved, or `null` if it can. */
  problem(key: string, value: string, locale: L): SiteTextProblem | null
  /** Only editable keys with a non-empty text, trimmed. A key the code removed drops by itself; an empty field means "back to the original". */
  clean: (value: unknown) => SiteTextOverrides
  /** `base` with the clean overrides on top. */
  merge: <T extends MessageTree>(base: T, overrides: unknown) => T
}

const defaultMaxLength = (original: string) => Math.max(60, original.length * 2)

/**
 * Decides which fixed texts of the site can be changed from `/admin` and with
 * which rules. The plugin (validation on save), the loader (merge on read) and
 * the admin field use the same definition, so they always agree.
 */
export const defineSiteTexts = <L extends string>({
  messages,
  defaultLocale: defaultLocaleOption,
  exclude = {},
  maxLength = defaultMaxLength,
}: DefineSiteTextsOptions<L>): SiteTexts<L> => {
  const locales = Object.keys(messages) as L[]
  const defaultLocale = defaultLocaleOption ?? locales[0]
  if (!defaultLocale || !locales.includes(defaultLocale)) {
    throw new Error('defineSiteTexts: messages needs the default locale')
  }

  const defaults = Object.fromEntries(
    locales.map((locale) => [locale, flattenMessages(messages[locale])]),
  ) as Record<L, Record<string, string>>

  const excludedSections = new Set(exclude.sections ?? [])
  const excludedKey =
    exclude.keys instanceof RegExp
      ? (key: string) => (exclude.keys as RegExp).test(key)
      : (exclude.keys ?? (() => false))

  const isEditable = (key: string) =>
    Object.hasOwn(defaults[defaultLocale], key) &&
    !excludedSections.has(key.split('.')[0] as string) &&
    !excludedKey(key)

  const keys = Object.keys(defaults[defaultLocale]).filter(isEditable)
  const sections: Record<string, string[]> = {}
  for (const key of keys) {
    const section = key.split('.')[0] as string
    sections[section] = [...(sections[section] ?? []), key]
  }

  const resolveLocale = (locale: unknown): L =>
    locales.includes(locale as L) ? (locale as L) : defaultLocale

  const original = (key: string, locale: L) =>
    defaults[locale][key] ?? defaults[defaultLocale][key] ?? ''

  const problem = (key: string, value: string, locale: L): SiteTextProblem | null => {
    const expected = messageVariables(original(key, locale)) ?? []
    const found = messageVariables(value)
    if (found === null) return { type: 'braces' }
    if (found.join() !== expected.join()) return { type: 'variables', expected }

    const max = maxLength(original(key, locale), key)
    return max !== false && value.length > max ? { type: 'length', max } : null
  }

  const clean = (value: unknown): SiteTextOverrides => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const result: SiteTextOverrides = {}
    for (const [key, text] of Object.entries(value)) {
      if (typeof text === 'string' && text.trim() !== '' && isEditable(key)) {
        result[key] = text.trim()
      }
    }
    return result
  }

  return {
    locales,
    defaultLocale,
    defaults,
    keys,
    sections,
    isEditable,
    resolveLocale,
    problem,
    clean,
    merge: (base, overrides) => mergeMessages(base, clean(overrides)),
  }
}
