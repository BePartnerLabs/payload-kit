import { cloudflareImageUrl, type Quality } from '../url.js'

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
      { width, quality: quality ?? options.quality, format: 'auto' },
      { baseUrl: options.baseUrl, fallbackToOriginal: options.fallbackToOriginal },
    )
  }
}
