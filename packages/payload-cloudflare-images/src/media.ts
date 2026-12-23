import type { Gravity } from './url.js'

/** The fields of a Payload upload document this package reads. */
export interface MediaLike {
  url?: string | null
  mimeType?: string | null
  /** Pixels of the original, as Payload stores them. */
  width?: number | null
  height?: number | null
  /** Payload's focal point, 0–100 from the left. */
  focalX?: number | null
  /** Payload's focal point, 0–100 from the top. */
  focalY?: number | null
}

const percent = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : undefined

/**
 * The focal point the editor chose in the admin, as Cloudflare's gravity. Rounded
 * to hundredths, so moving it a pixel doesn't make a new transformation. None for
 * the center (Cloudflare's default) or a document without one.
 */
export function focalGravity(media: MediaLike): Gravity | undefined {
  const x = percent(media.focalX)
  const y = percent(media.focalY)
  if (x === undefined || y === undefined) return undefined
  const gravity = { x: Math.round(x) / 100, y: Math.round(y) / 100 }
  return gravity.x === 0.5 && gravity.y === 0.5 ? undefined : gravity
}
