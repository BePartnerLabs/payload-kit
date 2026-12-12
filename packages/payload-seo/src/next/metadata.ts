import type { Metadata } from 'next'
import { absoluteUrl } from '../url.js'

type OpenGraph = NonNullable<Metadata['openGraph']>

export type SeoImage =
  | {
      url?: string | null
      sizes?: Record<string, { url?: string | null } | undefined> | null
    }
  | number
  | string
  | null
  | undefined

/** Shape `generateMeta` reads: the official plugin's `meta` plus the share fields. */
export type SeoDoc = {
  title?: unknown
  name?: unknown
  meta?: {
    title?: string | null
    description?: string | null
    image?: SeoImage
    ogTitle?: string | null
    ogDescription?: string | null
  } | null
} | null

export type CreateMetadataOptions = {
  siteName: string
  /** Public origin; relative media URLs are resolved against it. */
  serverUrl: string
  /** Last fallback for the share image. Use a raster: social crawlers don't render SVG. */
  defaultImage?: { url: string; width?: number; height?: number }
  /** `og:description` when a page has none. */
  defaultDescription?: string
  /** Between the page label and the site name. Default ` | `. */
  separator?: string
  /** Upload size to prefer for the share image. Default `og` (1200×630). */
  imageSize?: string
}

export type GenerateMetaArgs = {
  doc: SeoDoc
  /** Canonical path, locale prefix included. Resolved against `metadataBase`. */
  path?: string
  /** hreflang map. Pass it only when every locale's path is known: a wrong hreflang is worse than none. */
  languages?: Record<string, string>
  /** For articles: `og:type` `article` with its dates. */
  article?: { publishedTime?: string | null; modifiedTime?: string | null }
  /** Image used when `meta.image` is empty, e.g. the document's hero. */
  fallbackImage?: SeoImage
}

/**
 * Next metadata bound to one site. The title cascades `meta.title` → `title`
 * → `name` → site name, so a page nobody filled in still says what it is; the
 * share image cascades `meta.image` → `fallbackImage` → `defaultImage`.
 */
export const createMetadata = (options: CreateMetadataOptions) => {
  const { siteName, serverUrl, defaultImage, defaultDescription } = options
  const separator = options.separator ?? ' | '
  const imageSize = options.imageSize ?? 'og'
  const mark = separator.trim()

  const defaultOpenGraph: OpenGraph = {
    type: 'website',
    siteName,
    title: siteName,
    ...(defaultDescription && { description: defaultDescription }),
    ...(defaultImage && {
      images: [{ ...defaultImage, url: absoluteUrl(defaultImage.url, serverUrl) }],
    }),
  }

  /** Site defaults under the page's own values; images are replaced, never merged. */
  const mergeOpenGraph = (og?: OpenGraph): OpenGraph =>
    ({
      ...defaultOpenGraph,
      ...og,
      images: og?.images ?? defaultOpenGraph.images,
    }) as OpenGraph

  const resolveImage = (image: SeoImage): string | null => {
    if (!image || typeof image !== 'object') return null
    const candidate = image.sizes?.[imageSize]?.url || image.url
    return candidate ? absoluteUrl(candidate, serverUrl) : null
  }

  /** Editors often type the brand at the end ("X | Site"); keep it once. */
  const stripSiteName = (label: string): string => {
    const trimmed = label.trim()
    if (!trimmed.toLowerCase().endsWith(siteName.toLowerCase())) return trimmed
    const head = trimmed.slice(0, -siteName.length).trimEnd()
    if (mark && head.endsWith(mark)) return head.slice(0, -mark.length).trim()
    return trimmed
  }

  const generateMeta = ({
    doc,
    path,
    languages,
    article,
    fallbackImage,
  }: GenerateMetaArgs): Metadata => {
    const own = [doc?.meta?.title, doc?.title, doc?.name].find(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    )
    const label = own ? stripSiteName(own) : ''
    const title = label ? `${label}${separator}${siteName}` : siteName

    const description = doc?.meta?.description || undefined
    const ogTitle = doc?.meta?.ogTitle?.trim() || title
    const ogDescription = doc?.meta?.ogDescription?.trim() || description
    const image = resolveImage(doc?.meta?.image) ?? resolveImage(fallbackImage)

    return {
      title,
      ...(description && { description }),
      ...((path || languages) && {
        alternates: {
          ...(path && { canonical: path }),
          ...(languages && { languages }),
        },
      }),
      openGraph: mergeOpenGraph({
        title: ogTitle,
        ...(ogDescription && { description: ogDescription }),
        ...(image && { images: [{ url: image }] }),
        url: path ?? '/',
        ...(article && {
          type: 'article',
          ...(article.publishedTime && { publishedTime: article.publishedTime }),
          ...(article.modifiedTime && { modifiedTime: article.modifiedTime }),
        }),
      } as OpenGraph),
    }
  }

  return { generateMeta, mergeOpenGraph }
}
