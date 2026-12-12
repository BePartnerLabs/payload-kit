import { seoPlugin as payloadSeoPlugin } from '@payloadcms/plugin-seo'
import type { GenerateTitle, GenerateURL, SEOPluginConfig } from '@payloadcms/plugin-seo/types'
import type { Field, Plugin } from 'payload'
import { absoluteUrl } from '../url.js'

type Labeled = Record<string, string> | string

export type ShareFieldsLabels = {
  ogTitle?: { label?: Labeled; description?: Labeled }
  ogDescription?: { label?: Labeled; description?: Labeled }
}

const defaultShareLabels: Required<ShareFieldsLabels> = {
  ogTitle: {
    label: 'Share title',
    description:
      'Optional. The title shown when the page is shared (WhatsApp, LinkedIn, Slack). Empty uses the meta title.',
  },
  ogDescription: {
    label: 'Share description',
    description: 'Optional. The text under the share title. Empty uses the meta description.',
  },
}

/**
 * `meta.ogTitle` and `meta.ogDescription`: what a shared link card says, when
 * it should differ from the search result (written to rank, with the brand at
 * the end). Read by `generateMeta` from `/next`. Exported on its own for
 * collections that build their SEO tab by hand.
 */
export const shareFields = (labels: ShareFieldsLabels = {}): Field[] => {
  const og = { ...defaultShareLabels.ogTitle, ...labels.ogTitle }
  const desc = { ...defaultShareLabels.ogDescription, ...labels.ogDescription }
  return [
    {
      name: 'ogTitle',
      type: 'text',
      localized: true,
      label: og.label,
      admin: { description: og.description },
    },
    {
      name: 'ogDescription',
      type: 'textarea',
      localized: true,
      label: desc.label,
      admin: { description: desc.description },
    },
  ] as Field[]
}

type TitledDoc = { title?: unknown; name?: unknown; slug?: unknown }

/** The document's own label: `title`, else `name`. No site suffix: `generateMeta` adds it. */
export const defaultGenerateTitle: GenerateTitle<TitledDoc> = ({ doc }) => {
  const label = doc?.title ?? doc?.name
  return typeof label === 'string' ? label : ''
}

export type SeoPluginOptions = Omit<SEOPluginConfig, 'generateURL'> & {
  /** Public origin of the site, for the admin preview URL. The package never reads `process.env`. */
  siteUrl: string
  /** Public path of a document. Default `/<slug>`. */
  pathOf?: (doc: TitledDoc, collection?: string) => string | null
  /** Adds `ogTitle`/`ogDescription` to the injected SEO fields. `true` uses English labels. */
  shareFields?: boolean | ShareFieldsLabels
}

const slugPath = (doc: TitledDoc) => (typeof doc?.slug === 'string' ? `/${doc.slug}` : null)

/**
 * `@payloadcms/plugin-seo` with BPL defaults: title from `title`/`name`,
 * preview URL from `siteUrl` + `pathOf`, and optional share fields. Every
 * option of the official plugin passes through.
 */
export const seoPlugin = ({
  siteUrl,
  pathOf = slugPath,
  shareFields: share,
  generateTitle = defaultGenerateTitle,
  fields,
  ...rest
}: SeoPluginOptions): Plugin => {
  const generateURL: GenerateURL<TitledDoc> = ({ doc, collectionConfig }) => {
    const path = pathOf(doc, collectionConfig?.slug)
    return path ? absoluteUrl(path, siteUrl) : siteUrl
  }
  const extra = share ? shareFields(share === true ? {} : share) : []

  return payloadSeoPlugin({
    ...rest,
    generateTitle,
    generateURL,
    fields: ({ defaultFields }) => {
      const base = fields ? fields({ defaultFields }) : defaultFields
      return extra.length ? [...base, ...extra] : base
    },
  })
}
