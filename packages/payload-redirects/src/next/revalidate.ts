import { revalidateTag } from 'next/cache.js'
import type { CollectionAfterChangeHook } from 'payload'

/**
 * `afterChange` hook for the redirects collection: invalidates the table so an
 * edit lands without a deploy. Pass it in `redirectsPlugin({ overrides: { hooks } })`.
 *
 * Migrations and scripts run outside a Next request, where `revalidateTag`
 * throws; they pass `context: { disableRevalidate: true }` and it is skipped.
 */
export const revalidateRedirects =
  (tag = 'redirects'): CollectionAfterChangeHook =>
  ({ context, doc, req: { payload } }) => {
    if (context?.disableRevalidate) return doc
    payload.logger.info(`Revalidating ${tag}`)
    revalidateTag(tag, 'max')
    return doc
  }
