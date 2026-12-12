import type { NormalizedPath } from './normalizePath.js'

/** One resolved redirect, ready for the proxy lookup. */
export type RedirectEntry = {
  /** Normalized lookup key, e.g. `/old-page`. */
  from: string
  /** Resolved destination: a site path or an absolute URL. */
  to: string
  status: 301 | 302
}

/** The shape of a `redirects` document read with `depth: 1`. */
export type RedirectDoc = {
  id: number | string
  from?: string | null
  type?: string | null
  to?: {
    url?: string | null
    reference?: { relationTo?: string | null; value?: unknown } | null
  } | null
}

/** Turns a referenced document into its public path, or `null` when it has none. */
export type ResolvePath = (relationTo: string, doc: Record<string, unknown>) => string | null

/** Default: `pages` live at `/<slug>`, any other collection at `/<collection>/<slug>`. */
export const defaultResolvePath: ResolvePath = (relationTo, doc) => {
  const slug = typeof doc.slug === 'string' ? doc.slug : null
  if (!slug) return null
  return relationTo === 'pages' ? `/${slug}` : `/${relationTo}/${slug}`
}

export type BuildRedirectEntriesOptions = {
  normalizePath: (input: string) => NormalizedPath
  /** Normalized paths of published pages: a redirect never shadows a live page. */
  livePaths?: Set<string>
  resolvePath?: ResolvePath
  /** Reports each dropped row and why. */
  onSkip?: (reason: string) => void
}

/**
 * Flattens redirect documents into lookup entries. Pure, so the rules are testable
 * without a database. Rows are dropped when they have no destination, point at
 * themselves, or would make a published page unreachable.
 */
export const buildRedirectEntries = (
  docs: RedirectDoc[],
  {
    normalizePath,
    livePaths = new Set(),
    resolvePath = defaultResolvePath,
    onSkip = () => {},
  }: BuildRedirectEntriesOptions,
): RedirectEntry[] => {
  const entries: RedirectEntry[] = []

  for (const doc of docs) {
    if (!doc.from) continue

    const reference = doc.to?.reference
    let to: string | null = null

    if (doc.to?.url) {
      to = doc.to.url
    } else if (reference?.relationTo && reference.value && typeof reference.value === 'object') {
      to = resolvePath(reference.relationTo, reference.value as Record<string, unknown>)
    }

    if (!to) {
      onSkip(`Redirect ${doc.id}: no destination, ignored.`)
      continue
    }

    const { path } = normalizePath(doc.from)

    if (livePaths.has(path)) {
      onSkip(
        `Redirect ${doc.id}: "${path}" is a published page, ignored so the page stays reachable.`,
      )
      continue
    }

    if (path === normalizePath(to).path) {
      onSkip(`Redirect ${doc.id}: "${path}" points at itself, ignored.`)
      continue
    }

    entries.push({ from: path, to, status: doc.type === '302' ? 302 : 301 })
  }

  return entries
}
