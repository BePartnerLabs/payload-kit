import type { Config, Plugin } from 'payload'

export type HelloPluginOptions = {
  /** Slugs of the collections that get the `hello` field. */
  collections: string[]
  /** Default value for the field. */
  greeting?: string
}

/**
 * Adds a read-only `hello` text field to the given collections.
 * Exists only to prove the payload-kit build and publish pipeline end to end.
 */
export const helloPlugin =
  ({ collections, greeting = 'Hello from payload-kit' }: HelloPluginOptions): Plugin =>
  (config: Config): Config => ({
    ...config,
    collections: (config.collections ?? []).map((collection) =>
      collections.includes(collection.slug)
        ? {
            ...collection,
            fields: [
              ...collection.fields,
              {
                name: 'hello',
                type: 'text',
                defaultValue: greeting,
                admin: { readOnly: true },
              },
            ],
          }
        : collection,
    ),
  })
