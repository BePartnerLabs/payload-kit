export type NormalizedPath = {
  /** Locale-free, slash-normalized path used as the lookup key. */
  path: string
  /** Locale prefix found at the start of the input, if any. */
  locale: string | null
}

export type PathNormalizerOptions = {
  /** Locale codes the site uses as path prefixes, e.g. `['en', 'es']`. Omit for single-locale sites. */
  locales?: string[]
  /** Locale served without prefix; `applyLocale` leaves it out. */
  defaultLocale?: string
}

export type PathNormalizer = {
  normalizePath: (input: string) => NormalizedPath
  applyLocale: (target: string, locale: string | null) => string
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Builds the path helpers shared by the admin (normalizing `from` on save) and the
 * proxy (normalizing the requested path), so both sides always agree on the key.
 */
export const createPathNormalizer = ({
  locales = [],
  defaultLocale,
}: PathNormalizerOptions = {}): PathNormalizer => {
  const localePrefix = locales.length
    ? new RegExp(`^/(${locales.map(escapeRegExp).join('|')})(?=/|$)`, 'i')
    : null

  /**
   * Turns whatever an editor pastes or a browser requests into one canonical key:
   * full URLs keep only their path, query and hash are dropped, casing is lowered,
   * the locale prefix is split off and duplicate or trailing slashes are removed.
   */
  const normalizePath = (input: string): NormalizedPath => {
    let path = (input ?? '').trim()
    if (!path) return { path: '/', locale: null }

    if (/^https?:\/\//i.test(path)) {
      try {
        path = new URL(path).pathname
      } catch {
        // Malformed URL: treat it as a path.
      }
    }

    path = path.split(/[?#]/)[0] ?? ''
    if (!path.startsWith('/')) path = `/${path}`
    path = path.toLowerCase()

    let locale: string | null = null
    const match = localePrefix ? path.match(localePrefix) : null
    if (match) {
      locale = (match[1] ?? '').toLowerCase()
      path = path.slice(match[0].length) || '/'
    }

    path = path.replace(/\/{2,}/g, '/')
    if (path.length > 1) path = path.replace(/\/+$/, '')

    return { path, locale }
  }

  /**
   * Re-applies the visitor's locale to a site-relative target so they stay in their
   * language. Absolute targets and targets that already carry a locale are untouched.
   */
  const applyLocale = (target: string, locale: string | null): string => {
    if (!locale || locale === defaultLocale) return target
    if (!target.startsWith('/')) return target
    if (localePrefix?.test(target)) return target
    return `/${locale}${target === '/' ? '' : target}`
  }

  return { normalizePath, applyLocale }
}
