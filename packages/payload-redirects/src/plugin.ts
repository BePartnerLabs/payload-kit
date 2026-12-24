import { redirectsPlugin as payloadRedirectsPlugin } from '@payloadcms/plugin-redirects'
import type { CollectionConfig, Field, Plugin } from 'payload'
import { adminOnly } from './adminOnly.js'
import type { NormalizedPath } from './normalizePath.js'

export type RedirectsPluginOptions = {
  /** Collections a redirect can point to, e.g. `['pages', 'posts']`. */
  collections: string[]
  /** Normalizer from `createPathNormalizer`: `from` is stored exactly as it will match. */
  normalizePath: (input: string) => NormalizedPath
  /** Status offered to editors. Default `'301'`. */
  defaultType?: '301' | '302'
  /** Admin copy. Every key has a neutral English default. */
  labels?: {
    collectionDescription?: string
    fromDescription?: string
    fromPlaceholder?: string
    typeDescription?: string
  }
  /**
   * Any other collection override (admin group, access, hooks…), merged last. By default
   * anyone reads the redirects and only who may enter the admin panel changes them.
   */
  overrides?: Partial<Omit<CollectionConfig, 'fields'>>
}

const defaults = {
  collectionDescription: 'Send an old URL to a current one. Works for any path.',
  fromDescription:
    'The old path, e.g. /old-page. A full URL, a trailing slash or a locale prefix are cleaned up on save.',
  fromPlaceholder: '/old-page',
  typeDescription:
    '301 for a URL that moved for good (search engines transfer its ranking). 302 only for a temporary detour.',
}

/**
 * Payload's redirects collection with 301/302 per redirect (the stock plugin
 * produces a 307) and `from` normalized on save, so trailing slashes, locale
 * prefixes, pasted URLs and casing never become silent no-matches.
 */
export const redirectsPlugin = ({
  collections,
  normalizePath,
  defaultType = '301',
  labels = {},
  overrides = {},
}: RedirectsPluginOptions): Plugin => {
  const copy = { ...defaults, ...labels }

  const withNormalizedFrom = ({ defaultFields }: { defaultFields: Field[] }): Field[] =>
    defaultFields.map((field) =>
      'name' in field && field.name === 'from'
        ? ({
            ...field,
            hooks: {
              beforeValidate: [
                ({ value }: { value?: unknown }) =>
                  typeof value === 'string' ? normalizePath(value).path : value,
              ],
            },
            admin: { description: copy.fromDescription, placeholder: copy.fromPlaceholder },
          } as Field)
        : field,
    )

  return payloadRedirectsPlugin({
    collections,
    redirectTypes: ['301', '302'],
    redirectTypeFieldOverride: {
      defaultValue: defaultType,
      admin: { description: copy.typeDescription },
    },
    overrides: {
      ...overrides,
      access: {
        create: adminOnly,
        // Reading redirects is public; their history is not. Payload 4 keeps versions by
        // default and would open them to whoever reads the document.
        readVersions: adminOnly,
        update: adminOnly,
        delete: adminOnly,
        ...overrides.access,
      },
      admin: { description: copy.collectionDescription, ...overrides.admin },
      fields: withNormalizedFrom,
    },
  })
}
