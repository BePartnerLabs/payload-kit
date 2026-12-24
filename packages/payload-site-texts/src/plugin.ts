import type { Access, GlobalAfterChangeHook, GlobalConfig, Plugin } from 'payload'
import { adminOnly } from './adminOnly.js'
import type { SiteTextProblem, SiteTexts } from './defineSiteTexts.js'
import { type SiteTextsUiLabels, siteTextsFieldData } from './fieldData.js'
import type { SiteTextsTab } from './tabs.js'

export type SiteTextsPluginOptions = {
  /** The definition from `defineSiteTexts`, shared with the loader. */
  texts: SiteTexts
  /** Slug of the global. Default `site-texts`. Use the same one in the loader. */
  slug?: string
  /** Tabs of the admin field, by section. Default: one tab with every section. */
  tabs?: SiteTextsTab[]
  /** Section titles per admin language: `{ es: { nav: 'Navegación' } }`. Default: the section key. */
  sectionLabels?: Record<string, Record<string, string>>
  /** Words of the admin field per admin language, on top of the English defaults. */
  uiLabels?: Record<string, Partial<SiteTextsUiLabels>>
  /**
   * Path of the admin field component, like any Payload component path; it gets
   * the same `siteTexts` client prop. `false` for Payload's JSON field.
   * Default: the package's tabbed editor.
   */
  fieldComponent?: string | false
  /** `afterChange` hooks of the global, e.g. `revalidateSiteTexts()` from `/next`. */
  afterChange?: GlobalAfterChangeHook[]
  /** Default: who may enter the admin panel, for read, update and the versions. The site renders the texts through the loader, which skips access on the server; open `read` only if something outside the site needs them from the API. */
  access?: { read?: Access; update?: Access }
  /** Error shown when a text can't be saved. Default: neutral English. */
  describeProblem?: (key: string, problem: SiteTextProblem) => string
  /** Any other global override (label, admin group, description…), merged last. */
  overrides?: Partial<Omit<GlobalConfig, 'slug' | 'fields'>>
}

const defaultDescribe = (key: string, problem: SiteTextProblem) => {
  if (problem.type === 'braces') return `${key}: the curly braces do not match.`
  if (problem.type === 'length') return `${key}: ${problem.max} characters maximum.`
  const names = problem.expected.map((name) => `{${name}}`).join(', ')
  return `${key}: it must keep exactly these variables: ${names || 'none'}.`
}

/**
 * A global with the fixed texts of the site that editors can change without a
 * deploy. It stores only what changed, in one localized `json` field: a new
 * label in the code needs no migration. Versions are on so a bad change can be
 * rolled back.
 */
export const siteTextsPlugin =
  ({
    texts,
    slug = 'site-texts',
    tabs,
    sectionLabels,
    uiLabels,
    fieldComponent = '@be-partner-labs/payload-site-texts/ui#SiteTextsField',
    afterChange = [],
    access = {},
    describeProblem = defaultDescribe,
    overrides = {},
  }: SiteTextsPluginOptions): Plugin =>
  (config) => {
    const global: GlobalConfig = {
      slug,
      label: 'Site texts',
      admin: {
        description:
          'Labels, buttons and messages that are not part of any page. Leave a field empty to keep the current text.',
      },
      versions: true,
      ...overrides,
      access: {
        read: adminOnly,
        readVersions: adminOnly,
        update: adminOnly,
        ...access,
        ...overrides.access,
      },
      hooks: {
        ...overrides.hooks,
        afterChange: [...afterChange, ...(overrides.hooks?.afterChange ?? [])],
      },
      fields: [
        {
          name: 'overrides',
          type: 'json',
          localized: Boolean(config.localization),
          label: 'Texts',
          admin: fieldComponent
            ? {
                components: {
                  Field: {
                    path: fieldComponent,
                    clientProps: {
                      siteTexts: siteTextsFieldData(texts, { tabs, sectionLabels, uiLabels }),
                    },
                  },
                },
              }
            : {},
          hooks: {
            beforeValidate: [({ value }) => texts.clean(value)],
          },
          validate: (value, { req }) => {
            const locale = texts.resolveLocale(req?.locale)
            for (const [key, text] of Object.entries(texts.clean(value))) {
              const problem = texts.problem(key, text, locale)
              if (problem) return describeProblem(key, problem)
            }
            return true
          },
        },
      ],
    }

    return { ...config, globals: [...(config.globals ?? []), global] }
  }
