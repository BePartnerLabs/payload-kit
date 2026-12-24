import type { CollectionSlug, Payload, SelectType, Where } from 'payload'
import {
  type BuildRedirectEntriesOptions,
  buildRedirectEntries,
  type RedirectDoc,
  type RedirectEntry,
} from './buildRedirectEntries.js'

export type LivePages = {
  collection: string
  /** Read each locale when slugs are localized. */
  locales?: string[]
  /** Public path of a document. Default `/<slug>`, whatever the collection. */
  pathOf?: (doc: Record<string, unknown>) => string | null
  /** Fields read per document; a custom `pathOf` that needs more passes them here. Default `{ slug: true }`. */
  select?: SelectType
}

export type GetRedirectEntriesOptions = Omit<BuildRedirectEntriesOptions, 'livePaths'> & {
  /** Slug of the redirects collection. Default `redirects`. */
  redirectsCollection?: string
  /**
   * Published pages a redirect must never shadow: one collection, or a list when
   * several have public pages. Omit to skip the check.
   */
  livePages?: LivePages | LivePages[]
}

const slugPath = (doc: Record<string, unknown>) =>
  typeof doc.slug === 'string' && doc.slug ? `/${doc.slug}` : null

const getLivePaths = async (
  payload: Payload,
  { collection, locales, pathOf = slugPath, select = { slug: true } }: LivePages,
  normalizePath: BuildRedirectEntriesOptions['normalizePath'],
): Promise<string[]> => {
  const slug = collection as CollectionSlug
  const hasDrafts = Boolean(payload.collections[slug]?.config.versions?.drafts)
  const where: Where | undefined = hasDrafts ? { _status: { equals: 'published' } } : undefined
  const paths: string[] = []

  for (const locale of locales ?? [undefined]) {
    const { docs } = await payload.find({
      collection: slug,
      depth: 0,
      // Explicit: Payload 4 applies access rules by default. Only paths come out of here.
      overrideAccess: true,
      limit: 0,
      pagination: false,
      // Only what pathOf reads: a full page (layout, blocks) per locale is heavy.
      select,
      ...(locale ? { locale } : {}),
      ...(where ? { where } : {}),
    })
    for (const doc of docs) {
      const path = pathOf(doc as Record<string, unknown>)
      if (path) paths.push(normalizePath(path).path)
    }
  }

  return paths
}

/** Reads the redirects collection and returns the lookup table for the proxy. */
export const getRedirectEntries = async (
  payload: Payload,
  { redirectsCollection = 'redirects', livePages, ...options }: GetRedirectEntriesOptions,
): Promise<RedirectEntry[]> => {
  const [{ docs }, ...livePaths] = await Promise.all([
    payload.find({
      collection: redirectsCollection as CollectionSlug,
      depth: 1,
      overrideAccess: true,
      limit: 0,
      pagination: false,
    }),
    ...[livePages ?? []].flat().map((live) => getLivePaths(payload, live, options.normalizePath)),
  ])

  return buildRedirectEntries(docs as unknown as RedirectDoc[], {
    onSkip: (reason) => payload.logger.warn(reason),
    ...options,
    livePaths: new Set(livePaths.flat()),
  })
}
