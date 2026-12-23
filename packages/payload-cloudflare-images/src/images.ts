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

export const DEFAULT_WIDTHS = [320, 640, 960, 1280, 1920] as const

/**
 * The smallest width of the list that covers `width` (the largest when none does).
 * next/image asks for 16 widths by default; snapped to a short list, an image
 * costs at most that many unique transformations instead of one per width.
 */
export function snapWidth(width: number, widths: readonly number[] = DEFAULT_WIDTHS): number {
  const sorted = [...widths].sort((a, b) => a - b)
  return sorted.find((candidate) => candidate >= width) ?? sorted.at(-1) ?? width
}

export interface ImagesConfig<P extends Presets> extends UrlConfig {
  presets?: P
  /** Applied under every preset. Default: `{ format: 'auto' }`. */
  defaults?: TransformOptions
  /**
   * The widths a `srcSet` may use. A short fixed list: every width is one more
   * unique transformation per image. Default: 320, 640, 960, 1280, 1920.
   */
  widths?: readonly number[]
  /**
   * Local development: `/cdn-cgi/image` only exists behind Cloudflare, so `url`
   * returns the original. Pass `process.env.NODE_ENV === 'development'`.
   */
  dev?: boolean
}

/** A media document, an image URL, or a relation that wasn't populated (an id, null). */
export type ImageSource = MediaLike | string | number | null | undefined

export type PresetOrOptions<P extends Presets> = (keyof P & string) | TransformOptions

/** What an `<img>` needs: `width`/`height` give the aspect ratio so the page doesn't jump. */
export interface ImageAttributes {
  src: string
  srcSet?: string
  width?: number
  height?: number
}

export interface Images<P extends Presets> {
  /**
   * The URL of `source` with a preset or options, plus `overrides`. For a media
   * document the gravity is its focal point unless the options set one.
   * Undefined when there is no URL to transform (an unpopulated relation).
   */
  url(
    source: ImageSource,
    preset: PresetOrOptions<P>,
    overrides?: TransformOptions,
  ): string | undefined
  /**
   * The same crop at the widths of `widths` (`"url 640w, url 960w"`), keeping
   * the preset's aspect ratio and the focal point. Only widths up to twice the
   * preset's and, for a document, up to the original's. Undefined in `dev`.
   */
  srcSet(
    source: ImageSource,
    preset: PresetOrOptions<P>,
    overrides?: TransformOptions,
  ): string | undefined
  /** `src`, `srcSet`, `width` and `height` for an `<img>`. */
  attributes(
    source: ImageSource,
    preset: PresetOrOptions<P>,
    overrides?: TransformOptions,
  ): ImageAttributes | undefined
  /** `width` rounded up to the nearest of `widths` (the largest when none covers it). */
  snap(width: number): number
  /** The options of a preset at another width, with the height scaled to keep the ratio. */
  atWidth(preset: PresetOrOptions<P>, width: number): TransformOptions
  presets: P
}

/** Same aspect ratio at another width; a height without a width can't be scaled, so it goes. */
export function scaleToWidth(options: TransformOptions, width: number): TransformOptions {
  const { height, ...rest } = options
  if (height === undefined || options.width === undefined) return { ...rest, width }
  return { ...rest, width, height: Math.max(1, Math.round((width * height) / options.width)) }
}

const isRaster = (mimeType: string | null | undefined) =>
  !mimeType || (mimeType.startsWith('image/') && mimeType !== 'image/svg+xml')

const positive = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined

export function createImages<const P extends Presets = Record<never, TransformOptions>>(
  config: ImagesConfig<P>,
): Images<P> {
  const presets = definePresets(config.presets ?? ({} as P))
  const defaults = config.defaults ?? { format: 'auto' }
  validateOptions(defaults)
  const widths = [...(config.widths ?? DEFAULT_WIDTHS)].sort((a, b) => a - b)
  for (const width of widths) validateOptions({ width })

  const resolve = (preset: PresetOrOptions<P>): TransformOptions => {
    if (typeof preset !== 'string') return preset
    const named = presets[preset]
    if (!named) throw new RangeError(`[payload-cloudflare-images] unknown preset "${preset}"`)
    return named
  }

  const url: Images<P>['url'] = (source, preset, overrides) => {
    const merged: TransformOptions = { ...defaults, ...resolve(preset), ...overrides }
    validateOptions(merged)
    if (typeof source === 'string') {
      return config.dev ? source : cloudflareImageUrl(source, merged, config)
    }
    if (!source || typeof source !== 'object' || !source.url) return undefined
    // An SVG gains nothing; a video (media collections often take both) isn't an image.
    if (config.dev || !isRaster(source.mimeType)) return source.url
    if (merged.gravity === undefined) merged.gravity = focalGravity(source)
    return cloudflareImageUrl(source.url, merged, config)
  }

  const srcSet: Images<P>['srcSet'] = (source, preset, overrides) => {
    if (config.dev) return undefined
    if (typeof source === 'object' && source && !isRaster(source.mimeType)) return undefined
    const options = { ...resolve(preset), ...overrides }
    const original = typeof source === 'object' && source ? positive(source.width) : undefined
    const max = Math.min(
      options.width ? options.width * 2 : Number.POSITIVE_INFINITY,
      original ?? Number.POSITIVE_INFINITY,
    )
    let chosen = widths.filter((width) => width <= max)
    if (chosen.length === 0) chosen = [Math.min(options.width ?? widths[0] ?? 640, max)]
    const entries: string[] = []
    for (const width of chosen) {
      const value = url(source, scaleToWidth(options, width))
      if (!value) return undefined
      entries.push(`${value} ${width}w`)
    }
    return entries.join(', ')
  }

  return {
    presets,
    url,
    srcSet,
    snap: (width) => snapWidth(width, widths),
    atWidth: (preset, width) => scaleToWidth(resolve(preset), width),
    attributes(source, preset, overrides) {
      const src = url(source, preset, overrides)
      if (!src) return undefined
      const options = { ...resolve(preset), ...overrides }
      const media = typeof source === 'object' && source ? source : undefined
      const mw = positive(media?.width)
      const mh = positive(media?.height)
      let width: number | undefined
      let height: number | undefined
      if (options.width && options.height) {
        width = options.width
        height = options.height
      } else if (mw && mh) {
        width = options.width ? Math.min(options.width, mw) : mw
        height = Math.round((width * mh) / mw)
      }
      const set = srcSet(source, preset, overrides)
      return {
        src,
        ...(set ? { srcSet: set } : {}),
        ...(width && height ? { width, height } : {}),
      }
    },
  }
}
