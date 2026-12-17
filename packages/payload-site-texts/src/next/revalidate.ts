import { revalidateTag } from 'next/cache.js'
import type { GlobalAfterChangeHook } from 'payload'

export type RevalidateSiteTextsOptions = {
  /** The loader's tag. Default `site-texts`. */
  tag?: string
  /** Cache profile for `revalidateTag`. Default `{ expire: 0 }`: whoever changes a label reloads right away and must see it. */
  profile?: Parameters<typeof revalidateTag>[1]
}

/**
 * `afterChange` hook of the global: invalidates the loader's cache so an edit
 * shows without a deploy. Pass it in `siteTextsPlugin({ afterChange })`.
 * Scripts and seeds pass `context: { disableRevalidate: true }`; outside a
 * request it only logs a warning.
 */
export const revalidateSiteTexts =
  ({
    tag = 'site-texts',
    profile = { expire: 0 },
  }: RevalidateSiteTextsOptions = {}): GlobalAfterChangeHook =>
  ({ context, doc, req: { payload } }) => {
    if (context?.disableRevalidate) return doc
    try {
      revalidateTag(tag, profile)
    } catch (error) {
      payload.logger.warn(
        `Could not revalidate ${tag} outside a request: ${(error as Error).message}`,
      )
    }
    return doc
  }
