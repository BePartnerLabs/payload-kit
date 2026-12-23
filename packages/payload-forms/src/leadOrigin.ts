import type { SubmissionEntry } from './validation.js'

export interface LeadOriginOptions {
  /**
   * Cookies to copy, by name, and the field each is stored as. Default: the five
   * `utm_*` as `lead-utm-source`, `lead-utm-medium`… (a middleware of the site
   * saves them from the query string; this only reads them).
   */
  cookies?: Record<string, string>
  /** Field of the page the form was sent from. Default: `lead-source-page`. */
  pageField?: string
  /** Characters per value. Default: 200. */
  maxLength?: number
}

export const DEFAULT_LEAD_COOKIES: Readonly<Record<string, string>> = {
  utm_source: 'lead-utm-source',
  utm_medium: 'lead-utm-medium',
  utm_campaign: 'lead-utm-campaign',
  utm_term: 'lead-utm-term',
  utm_content: 'lead-utm-content',
}

const parseCookies = (header: string | null) => {
  const cookies = new Map<string, string>()
  for (const part of (header ?? '').split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    const raw = part.slice(index + 1).trim()
    let value = raw
    try {
      value = decodeURIComponent(raw)
    } catch {}
    cookies.set(part.slice(0, index).trim(), value)
  }
  return cookies
}

const hostOf = (url: string) => /^[a-z][a-z\d+.-]*:\/\/([^/?#]+)/i.exec(url)?.[1]?.toLowerCase()
const pathOf = (url: string) => {
  const rest = url.replace(/^[a-z][a-z\d+.-]*:\/\/[^/?#]+/i, '')
  return rest.split(/[?#]/)[0] || '/'
}

/** Control characters and DEL, removed from browser values. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are removed on purpose
const CONTROL = /[\x00-\x1f\x7f]/g

/**
 * Where a submission came from, written by the server so every form gets it
 * without declaring hidden fields: the page (only when the referer is this
 * site: a foreign one is whatever a third party wrote) without its query
 * string, and the campaign cookies. Values are cleaned and capped: they come
 * from the browser and end up in the database.
 */
export function leadOrigin(
  request: { headers: Headers; url: string },
  options: LeadOriginOptions = {},
): SubmissionEntry[] {
  const max = options.maxLength ?? 200
  const clean = (value: string) => value.replace(CONTROL, '').trim().slice(0, max)
  const entries: SubmissionEntry[] = []
  const referer = request.headers.get('referer')
  const host = hostOf(request.url)
  if (referer && host && hostOf(referer) === host) {
    const page = clean(pathOf(referer))
    if (page) entries.push({ field: options.pageField ?? 'lead-source-page', value: page })
  }
  const cookies = parseCookies(request.headers.get('cookie'))
  for (const [cookie, field] of Object.entries(options.cookies ?? DEFAULT_LEAD_COOKIES)) {
    const value = clean(cookies.get(cookie) ?? '')
    if (value) entries.push({ field, value })
  }
  return entries
}
