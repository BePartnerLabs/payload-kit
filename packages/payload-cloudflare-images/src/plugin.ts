import type { CollectionConfig, Plugin } from 'payload'
import type { Images, Presets } from './images.js'
import type { MediaLike } from './media.js'
import type { TransformOptions } from './url.js'

export interface ImagesPluginOptions<P extends Presets> {
  /** Slugs of the upload collections served through Cloudflare. */
  collections: string[]
  /** The `createImages` of the site, with its zone and presets. */
  images: Images<P>
  /**
   * The thumbnail of the admin (list, relation fields, the edit view), cropped
   * around the focal point. A preset of `images` or options.
   * Default: `{ width: 320, height: 320, fit: 'cover' }`.
   */
  adminThumbnail?: (keyof P & string) | TransformOptions
}

const DEFAULT_THUMBNAIL: TransformOptions = { width: 320, height: 320, fit: 'cover' }

/**
 * The upload collections that Cloudflare serves: their admin thumbnail is a
 * Cloudflare transformation, and they can't declare `imageSizes` (Cloudflare
 * makes the sizes, so sharp doesn't have to on every upload).
 */
export const imagesPlugin =
  <P extends Presets>({
    collections,
    images,
    adminThumbnail = DEFAULT_THUMBNAIL,
  }: ImagesPluginOptions<P>): Plugin =>
  (config) => {
    // Fails at startup for an unknown preset or a wrong option, not on a page.
    images.url('/check', adminThumbnail)
    const pending = new Set(collections)
    const withImages = (collection: CollectionConfig): CollectionConfig => {
      if (!pending.has(collection.slug)) return collection
      pending.delete(collection.slug)
      const { upload } = collection
      if (!upload) {
        throw new Error(
          `[payload-cloudflare-images] "${collection.slug}" is not an upload collection`,
        )
      }
      const options = upload === true ? {} : upload
      // Payload 4 has no `imageSizes` in the type, and refuses it at startup.
      const imageSizes = 'imageSizes' in options ? options.imageSizes : undefined
      if (Array.isArray(imageSizes) && imageSizes.length > 0) {
        throw new Error(
          `[payload-cloudflare-images] "${collection.slug}" declares imageSizes: remove them (Cloudflare makes the sizes; it needs a migration) or leave the collection out of the plugin`,
        )
      }
      return {
        ...collection,
        upload: {
          ...options,
          adminThumbnail:
            options.adminThumbnail ??
            (({ doc }) => images.url(doc as MediaLike, adminThumbnail) ?? null),
        },
      }
    }
    const result = { ...config, collections: (config.collections ?? []).map(withImages) }
    if (pending.size > 0) {
      throw new Error(`[payload-cloudflare-images] no collection "${[...pending].join('", "')}"`)
    }
    return result
  }
