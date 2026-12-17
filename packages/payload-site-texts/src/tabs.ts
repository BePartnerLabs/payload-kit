import type { SiteTexts } from './defineSiteTexts.js'

export type SiteTextsTab = {
  id: string
  /** A string, or one per admin language: `{ en: 'Forms', es: 'Formularios' }`. */
  label: string | Record<string, string>
  /** Top-level sections of the messages shown in this tab. */
  sections: string[]
}

export type TabsReport = {
  /** Editable sections in no tab: add them to one, or exclude them. */
  unlisted: string[]
  /** Sections listed in more than one place. */
  duplicated: string[]
  /** Listed sections that are not editable (removed, renamed or excluded). */
  unknown: string[]
  /** Sections without a label, as `<language>:<section>`. Only when `sectionLabels` is passed. */
  unlabeled: string[]
}

/**
 * Whether the tabs still match the messages. Meant for the site's test: a new
 * section in the messages file fails CI until someone decides where it is edited.
 *
 * @example expect(checkTabs(texts, tabs)).toEqual({ unlisted: [], duplicated: [], unknown: [], unlabeled: [] })
 */
export const checkTabs = (
  texts: Pick<SiteTexts, 'sections'>,
  tabs: SiteTextsTab[],
  sectionLabels?: Record<string, Record<string, string>>,
): TabsReport => {
  const sections = Object.keys(texts.sections)
  const listed = tabs.flatMap((tab) => tab.sections)
  return {
    unlisted: sections.filter((section) => !listed.includes(section)),
    duplicated: [...new Set(listed.filter((section, i) => listed.indexOf(section) !== i))],
    unknown: listed.filter((section) => !sections.includes(section)),
    unlabeled: Object.entries(sectionLabels ?? {}).flatMap(([language, labels]) =>
      sections.filter((section) => !labels[section]).map((section) => `${language}:${section}`),
    ),
  }
}

/**
 * The tabs the admin shows. A safety net for production: an unlisted section
 * lands in the first tab instead of disappearing, and unknown ones are dropped.
 * `checkTabs` in CI is what keeps you from relying on this.
 */
export const resolveTabs = (
  texts: Pick<SiteTexts, 'sections'>,
  tabs: SiteTextsTab[],
): SiteTextsTab[] => {
  const sections = Object.keys(texts.sections)
  const { unlisted } = checkTabs(texts, tabs)
  const seen = new Set<string>()
  const resolved = tabs.map((tab, index) => ({
    ...tab,
    sections: [...tab.sections, ...(index === 0 ? unlisted : [])].filter((section) => {
      if (!sections.includes(section) || seen.has(section)) return false
      seen.add(section)
      return true
    }),
  }))
  if (resolved.length === 0 && sections.length > 0) {
    return [{ id: 'texts', label: 'Texts', sections }]
  }
  return resolved
}
