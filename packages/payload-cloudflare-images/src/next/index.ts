import {
  type ImageSource,
  type Images,
  type PresetOrOptions,
  type Presets,
  snapWidth,
} from '../images.js'
import { cloudflareImageUrl, type Quality, type TransformOptions } from '../url.js'

/** What `next/image` passes to a loader (same shape as its `ImageLoaderProps`). */
export interface LoaderProps {
  src: string
  width: number
  quality?: number
}

export interface CloudflareLoaderOptions {
  /** Origin of the Cloudflare zone that serves the images, e.g. `https://img.example.com`. */
  baseUrl: string
  /** When `next/image` doesn't pass one. Default: Cloudflare's (85). */
  quality?: Quality
  /**
   * Local development: `/cdn-cgi/image` only exists behind Cloudflare, so the
   * original is returned (with the width in the query, which Next checks for).
   * Pass `process.env.NODE_ENV === 'development'`.
   */
  dev?: boolean
  /** `onerror=redirect` to the original if the transformation fails. Default: true. */
  fallbackToOriginal?: boolean
  /**
   * Each width next/image asks for is rounded up to the nearest of these, so an
   * image costs at most this many unique transformations instead of one per
   * width of Next's srcset (16 by default). Default: 320, 640, 960, 1280, 1920.
   */
  widths?: readonly number[]
}

/**
 * A loader for `next/image`: Cloudflare resizes, picks the format the browser
 * supports (`format=auto`) and caches. Never upscales (Cloudflare's default fit).
 *
 * ```ts
 * // src/imageLoader.ts, with images: { loader: 'custom', loaderFile: './src/imageLoader.ts' }
 * export default createCloudflareLoader({ baseUrl: 'https://img.example.com' })
 * ```
 */
export function createCloudflareLoader(options: CloudflareLoaderOptions) {
  return function cloudflareLoader({ src, width, quality }: LoaderProps): string {
    if (options.dev) return `${src}${src.includes('?') ? '&' : '?'}width=${width}`
    return cloudflareImageUrl(
      src,
      {
        width: snapWidth(width, options.widths),
        quality: quality ?? options.quality,
        format: 'auto',
      },
      { baseUrl: options.baseUrl, fallbackToOriginal: options.fallbackToOriginal },
    )
  }
}

/**
 * A loader for one `<Image>` with a crop: `next/image` only passes the width,
 * so the global loader can't know the preset. This one applies the preset's
 * crop and focal point at every width Next asks for, keeping its ratio.
 * Functions don't cross from a server component: use it in a client component.
 *
 * ```tsx
 * <Image loader={loaderFor(images, media, 'card')} src={media.url} width={800} height={600} alt="" />
 * ```
 */
export function loaderFor<P extends Presets>(
  images: Images<P>,
  source: ImageSource,
  preset: PresetOrOptions<P>,
  overrides?: TransformOptions,
) {
  return function presetLoader({ src, width, quality }: LoaderProps): string {
    const options = { ...images.atWidth(preset, images.snap(width)), ...overrides }
    if (quality !== undefined && overrides?.quality === undefined) options.quality = quality
    // An unpopulated relation (an id, null) still has the src next/image was given.
    const from =
      typeof source === 'string' || (typeof source === 'object' && source?.url) ? source : src
    return images.url(from, options) ?? src
  }
}
