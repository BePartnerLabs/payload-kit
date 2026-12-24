import type { Access, Field, GlobalAfterChangeHook, GlobalConfig, Plugin } from 'payload'
import { adminOnly } from './adminOnly.js'
import { GA4_ID, META_PIXEL_ID } from './browser/ids.js'

type Labels = Record<string, string>

export type AnalyticsFieldLabels = {
  ga4: Labels
  ga4Description: Labels
  metaPixel: Labels
  metaPixelDescription: Labels
  ga4Invalid: string
  metaPixelInvalid: string
}

export const DEFAULT_ANALYTICS_LABELS: AnalyticsFieldLabels = {
  ga4: { en: 'Google Analytics 4 measurement ID', es: 'ID de medición de Google Analytics 4' },
  ga4Description: {
    en: 'In Google Analytics: Admin, Data streams, your website.',
    es: 'En Google Analytics: Administrar, Flujos de datos, tu sitio web.',
  },
  metaPixel: { en: 'Meta pixel ID', es: 'ID del pixel de Meta' },
  metaPixelDescription: {
    en: "In Meta's Events Manager. Digits only.",
    es: 'En el Administrador de eventos de Meta. Son solo números.',
  },
  ga4Invalid: 'It starts with G-, e.g. G-ABC1234567.',
  metaPixelInvalid: 'Digits only, no spaces or dashes.',
}

export type AnalyticsPluginOptions = {
  /**
   * Slug of an existing global (site settings…) to add the fields to. Without
   * it the plugin creates its own global (`slug`).
   */
  global?: string
  /** Slug of the plugin's own global. Default `analytics`. Ignored with `global`. */
  slug?: string
  /** Wrap both fields in a group with this name (e.g. `analytics`). Default: top level. */
  group?: string
  /** Labels and messages, merged over the English and Spanish defaults. */
  labels?: Partial<AnalyticsFieldLabels>
  /** `afterChange` hooks of the global, e.g. to revalidate the cached ids. */
  afterChange?: GlobalAfterChangeHook[]
  /**
   * Own global only. Default: who may enter the admin panel. The ids are public
   * in the page anyway, but the site reads them on the server (`getAnalyticsIds`).
   */
  access?: { read?: Access; update?: Access }
}

const trim = ({ value }: { value?: unknown }) => (typeof value === 'string' ? value.trim() : value)

const idField = (
  name: string,
  pattern: RegExp,
  label: Labels,
  description: Labels,
  invalid: string,
): Field => ({
  name,
  type: 'text',
  label,
  admin: { description },
  hooks: { beforeValidate: [trim] },
  validate: (value: unknown) =>
    !value || (typeof value === 'string' && pattern.test(value.trim())) ? true : invalid,
})

/** The two id fields (`ga4MeasurementId`, `metaPixelId`), to place them yourself. */
export const analyticsFields = (labels: Partial<AnalyticsFieldLabels> = {}): Field[] => {
  const l = { ...DEFAULT_ANALYTICS_LABELS, ...labels }
  return [
    idField('ga4MeasurementId', GA4_ID, l.ga4, l.ga4Description, l.ga4Invalid),
    idField('metaPixelId', META_PIXEL_ID, l.metaPixel, l.metaPixelDescription, l.metaPixelInvalid),
  ]
}

/** The GA4 and Meta Pixel ids, editable from the admin and validated on save. */
export const analyticsPlugin =
  ({
    global,
    slug = 'analytics',
    group,
    labels,
    afterChange = [],
    access = {},
  }: AnalyticsPluginOptions = {}): Plugin =>
  (config) => {
    const idFields = analyticsFields(labels)
    const fields: Field[] = group ? [{ name: group, type: 'group', fields: idFields }] : idFields
    const withHooks = (g: GlobalConfig): GlobalConfig => ({
      ...g,
      hooks: { ...g.hooks, afterChange: [...(g.hooks?.afterChange ?? []), ...afterChange] },
    })

    if (global) {
      const globals = config.globals ?? []
      if (!globals.some((g) => g.slug === global)) {
        throw new Error(`analyticsPlugin: there is no global "${global}" to add the fields to`)
      }
      return {
        ...config,
        globals: globals.map((g) =>
          g.slug === global ? withHooks({ ...g, fields: [...g.fields, ...fields] }) : g,
        ),
      }
    }

    const own: GlobalConfig = withHooks({
      slug,
      label: { en: 'Analytics', es: 'Analítica' },
      access: { read: adminOnly, update: adminOnly, ...access },
      fields,
    })
    return { ...config, globals: [...(config.globals ?? []), own] }
  }
