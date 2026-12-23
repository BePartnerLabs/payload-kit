export type Fit = 'scale-down' | 'contain' | 'cover' | 'crop' | 'pad' | 'squeeze'
export type Format = 'auto' | 'avif' | 'webp' | 'jpeg' | 'baseline-jpeg'
export type Quality = number | 'high' | 'medium-high' | 'medium-low' | 'low'
export type Gravity =
  'auto' | 'face' | 'left' | 'right' | 'top' | 'bottom' | { x: number; y: number }

/** What Cloudflare does to the image. Only these are sent: any other key is ignored. */
export interface TransformOptions {
  /** Pixels, a positive integer. */
  width?: number
  /** Pixels, a positive integer. */
  height?: number
  /** Cloudflare's default is `scale-down`: never crops, never upscales. */
  fit?: Fit
  /** 1–100, or a perceptual level. Cloudflare's default is 85. */
  quality?: Quality
  format?: Format
  /** Device pixel ratio, up to 2. */
  dpr?: number
  /** Where to keep when cropping (`cover`, `crop`); `{ x, y }` from 0 to 1. */
  gravity?: Gravity
}

export interface UrlConfig {
  /** Origin of the Cloudflare zone that serves the images, e.g. `https://img.example.com`. */
  baseUrl: string
  /**
   * Send `onerror=redirect`: if the transformation fails (the monthly quota is
   * spent, a broken file), Cloudflare redirects to the original. Default: true.
   */
  fallbackToOriginal?: boolean
}

const FITS = new Set<string>(['scale-down', 'contain', 'cover', 'crop', 'pad', 'squeeze'])
const FORMATS = new Set<string>(['auto', 'avif', 'webp', 'jpeg', 'baseline-jpeg'])
const LEVELS = new Set<string>(['high', 'medium-high', 'medium-low', 'low'])
const NAMED_GRAVITY = new Set<string>(['auto', 'face', 'left', 'right', 'top', 'bottom'])
/** Gravity only changes the result when the image is cropped. */
const CROPPING = new Set<string>(['cover', 'crop'])

const pixels = (name: string, value: number) => {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(
      `[payload-cloudflare-images] ${name} must be a positive integer, got ${value}`,
    )
  }
  return `${name}=${value}`
}

const unit = (value: number) => {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`[payload-cloudflare-images] gravity x and y go from 0 to 1, got ${value}`)
  }
  return Math.round(value * 100) / 100
}

/** Throws a RangeError for a value Cloudflare would refuse. */
export function validateOptions(options: TransformOptions): void {
  serialize(options)
}

/**
 * The options as Cloudflare reads them, always in the same order: the same image
 * with the same options is the same URL, so it hits the cache and counts once
 * against the monthly unique transformations.
 */
export function serialize(options: TransformOptions): string[] {
  const { width, height, dpr, fit, gravity, quality, format } = options
  const out: string[] = []
  if (width !== undefined) out.push(pixels('width', width))
  if (height !== undefined) out.push(pixels('height', height))
  if (dpr !== undefined) {
    if (!Number.isFinite(dpr) || dpr <= 0 || dpr > 2) {
      throw new RangeError(`[payload-cloudflare-images] dpr goes up to 2, got ${dpr}`)
    }
    if (dpr !== 1) out.push(`dpr=${dpr}`)
  }
  if (fit !== undefined) {
    if (!FITS.has(fit)) throw new RangeError(`[payload-cloudflare-images] unknown fit "${fit}"`)
    out.push(`fit=${fit}`)
  }
  if (gravity !== undefined) {
    let value: string
    if (typeof gravity === 'string') {
      if (!NAMED_GRAVITY.has(gravity)) {
        throw new RangeError(`[payload-cloudflare-images] unknown gravity "${gravity}"`)
      }
      value = gravity
    } else {
      value = `${unit(gravity.x)}x${unit(gravity.y)}`
    }
    if (fit !== undefined && CROPPING.has(fit)) out.push(`gravity=${value}`)
  }
  if (quality !== undefined) {
    const ok =
      typeof quality === 'number'
        ? Number.isInteger(quality) && quality >= 1 && quality <= 100
        : LEVELS.has(quality)
    if (!ok)
      throw new RangeError(`[payload-cloudflare-images] quality goes from 1 to 100, got ${quality}`)
    out.push(`quality=${quality}`)
  }
  if (format !== undefined) {
    if (!FORMATS.has(format))
      throw new RangeError(`[payload-cloudflare-images] unknown format "${format}"`)
    out.push(`format=${format}`)
  }
  return out
}

const ABSOLUTE = /^[a-z][a-z\d+.-]*:/i
const originOf = (url: string) => /^[a-z][a-z\d+.-]*:\/\/[^/?#]+/i.exec(url)?.[0]?.toLowerCase()
const isSvg = (src: string) => /\.svg$/i.test(src.split(/[?#]/)[0] ?? '')

/**
 * The transformation URL for an image of the zone:
 * `https://img.example.com/cdn-cgi/image/width=800,format=auto/media/photo.jpg`.
 *
 * Left as it is: an image of another origin (only the zone's own images are
 * transformed, so nobody spends the quota on foreign ones), `data:`/`blob:` URLs
 * and SVGs (vectors: resizing them gains nothing and counts against the quota).
 */
export function cloudflareImageUrl(
  src: string,
  options: TransformOptions,
  config: UrlConfig,
): string {
  const base = config.baseUrl.replace(/\/+$/, '')
  const parts = serialize(options)
  if (!src || isSvg(src)) return src
  let path: string
  if (ABSOLUTE.test(src)) {
    if (originOf(src) !== originOf(base)) return src
    path = src.slice(originOf(src)?.length ?? 0) || '/'
  } else {
    path = src.startsWith('/') ? src : `/${src}`
  }
  if (path.startsWith('/cdn-cgi/')) return `${base}${path}`
  if (parts.length === 0) return `${base}${path}`
  if (config.fallbackToOriginal !== false) parts.push('onerror=redirect')
  return `${base}/cdn-cgi/image/${parts.join(',')}${path}`
}
