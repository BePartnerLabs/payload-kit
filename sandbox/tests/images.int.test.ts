import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { images } from '../src/images'

let payload: Payload

// 1×1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-cloudflare-images with a real Payload upload', () => {
  it('crops around the focal point the editor saved', async () => {
    const created = await payload.create({
      overrideAccess: true,
      collection: 'media',
      data: { alt: 'pixel' },
      file: { data: PNG, mimetype: 'image/png', name: 'pixel.png', size: PNG.length },
    })
    const media = await payload.update({
      overrideAccess: true,
      collection: 'media',
      id: created.id,
      data: { focalX: 30, focalY: 60 },
    })

    expect(media.url).toBeTruthy()
    const path = new URL(media.url as string, 'https://img.example.test').pathname
    expect(images.url(media, 'card')).toBe(
      `https://img.example.test/cdn-cgi/image/width=800,height=600,fit=cover,gravity=0.3x0.6,format=auto,onerror=redirect${path}`,
    )
    // Responsive: never wider than the original Payload measured (a 1×1 pixel here).
    expect(media.width).toBe(1)
    expect(images.srcSet(media, 'card')).toBe(
      `https://img.example.test/cdn-cgi/image/width=1,height=1,fit=cover,gravity=0.3x0.6,format=auto,onerror=redirect${path} 1w`,
    )
    // imagesPlugin: the admin thumbnail is a Cloudflare crop too.
    expect(media.thumbnailURL).toBe(
      `https://img.example.test/cdn-cgi/image/width=320,height=320,fit=cover,gravity=0.3x0.6,format=auto,onerror=redirect${path}`,
    )
  })

  it('a relation that was not populated gives no URL', async () => {
    const other = await payload.create({
      overrideAccess: true,
      collection: 'media',
      data: {},
      file: { data: PNG, mimetype: 'image/png', name: 'other.png', size: PNG.length },
    })
    expect(images.url(other.id, 'thumb')).toBeUndefined()
  })
})
