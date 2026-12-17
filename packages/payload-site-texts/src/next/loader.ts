import { unstable_cache } from 'next/cache.js'
import type { GlobalSlug, Payload } from 'payload'
import type { SiteTexts } from '../defineSiteTexts.js'
import type { MessageTree, SiteTextOverrides } from '../messages.js'

export type SiteTextsLoaderOptions = {
  /** How to get Payload, e.g. `() => getPayload({ config })`. Called only on a cache miss. */
  payload: () => Promise<Payload>
  /** The same definition the plugin uses. */
  texts: SiteTexts
  /** Slug of the global. Default `site-texts`. */
  slug?: string
  /** Cache tag, invalidated by `revalidateSiteTexts`. Default: the slug. */
  tag?: string
  /** Called when reading fails; the site keeps the file's texts either way. */
  onError?: (error: unknown) => void
}

/**
 * Reads the overrides through Next's data cache: one query per locale until an
 * editor saves (the global's hook invalidates the tag), not one per request.
 * **Never throws**: if the database fails or the global doesn't exist yet,
 * the site shows the file's texts.
 */
export const createSiteTextsLoader = ({
  payload,
  texts,
  slug = 'site-texts',
  tag = slug,
  onError,
}: SiteTextsLoaderOptions) => {
  const read = (locale: string) =>
    unstable_cache(
      async (): Promise<SiteTextOverrides> => {
        const doc = await (await payload()).findGlobal({
          slug: slug as GlobalSlug,
          depth: 0,
          locale: locale as Parameters<Payload['findGlobal']>[0]['locale'],
          // No locale fallback: the fallback of a text is the file of that same
          // locale, not what someone typed in another language.
          fallbackLocale: false,
          // Server code with a fixed slug and no user input: the texts render
          // for anonymous visitors while the global stays closed to the API.
          overrideAccess: true,
        })
        return texts.clean((doc as { overrides?: unknown }).overrides)
      },
      [slug, locale],
      { tags: [tag] },
    )()

  /** What editors changed for a locale. */
  const overrides = async (locale: string): Promise<SiteTextOverrides> => {
    try {
      return await read(texts.resolveLocale(locale))
    } catch (error) {
      onError?.(error)
      return {}
    }
  }

  /** The file's messages with the changes on top, ready for next-intl or any i18n library. */
  const messages = async <T extends MessageTree>(locale: string, base: T): Promise<T> =>
    texts.merge(base, await overrides(locale))

  return { overrides, messages }
}
