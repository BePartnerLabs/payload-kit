import { focalGravity, type MediaLike } from './media.js'
import {
  cloudflareImageUrl,
  type TransformOptions,
  type UrlConfig,
  validateOptions,
} from './url.js'

export type Presets = Record<string, TransformOptions>

/** Named crops, checked once at startup: a wrong value fails there, not on a page. */
export function definePresets<const P extends Presets>(presets: P): P {
  for (const [name, options] of Object.entries(presets)) {
    try {
      validateOptions(options)
    } catch (error) {
      throw new RangeError(`preset "${name}": ${(error as Error).message}`)
    }
  }
  return presets
}

export interface ImagesConfig<P extends Presets> extends UrlConfig {
  presets?: P
  /** Applied under every preset. Default: `{ format: 'auto' }`. */
  defaults?: TransformOptions
  /**
   * Local development: `/cdn-cgi/image` only exists behind Cloudflare, so `url`
   * returns the original. Pass `process.env.NODE_ENV === 'development'`.
   */
  dev?: boolean
}

/** A media document, an image URL, or a relation that wasn't populated (an id, null). */
export type ImageSource = MediaLike | string | number | null | undefined

export interface Images<P extends Presets> {
  /**
   * The URL of `source` with a preset or options, plus `overrides`. For a media
   * document the gravity is its focal point unless the options set one.
   * Undefined when there is no URL to transform (an unpopulated relation).
   */
  url(
    source: ImageSource,
    preset: (keyof P & string) | TransformOptions,
    overrides?: TransformOptions,
  ): string | undefined
  presets: P
}

export function createImages<const P extends Presets = Record<never, TransformOptions>>(
  config: ImagesConfig<P>,
): Images<P> {
  const presets = definePresets(config.presets ?? ({} as P))
  const defaults = config.defaults ?? { format: 'auto' }
  validateOptions(defaults)
  return {
    presets,
    url(source, preset, overrides) {
      let options: TransformOptions
      if (typeof preset === 'string') {
        const named = presets[preset]
        if (!named) throw new RangeError(`[payload-cloudflare-images] unknown preset "${preset}"`)
        options = named
      } else {
        options = preset
      }
      const merged: TransformOptions = { ...defaults, ...options, ...overrides }
      validateOptions(merged)
      if (typeof source === 'string') {
        return config.dev ? source : cloudflareImageUrl(source, merged, config)
      }
      if (!source || typeof source !== 'object' || !source.url) return undefined
      if (config.dev || source.mimeType === 'image/svg+xml') return source.url
      if (merged.gravity === undefined) merged.gravity = focalGravity(source)
      return cloudflareImageUrl(source.url, merged, config)
    },
  }
}
