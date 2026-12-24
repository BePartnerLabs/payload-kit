import type { CollectionConfig, Config, GetAdminThumbnail, UploadConfig } from 'payload'
import { describe, expect, it } from 'vitest'
import { createImages, imagesPlugin } from './index.js'

const images = createImages({
  baseUrl: 'https://img.example.com',
  presets: { tiny: { width: 64, height: 64, fit: 'cover' } },
})
const media: CollectionConfig = { slug: 'media', upload: { focalPoint: true }, fields: [] }
const pages: CollectionConfig = { slug: 'pages', fields: [] }
const run = (config: Partial<Config>, options: Parameters<typeof imagesPlugin>[0]) =>
  imagesPlugin(options)(config as Config) as Config
const thumbnailOf = (config: Config, slug = 'media') => {
  const upload = config.collections?.find((c) => c.slug === slug)?.upload as UploadConfig
  return upload.adminThumbnail as GetAdminThumbnail
}

const doc = { url: 'https://img.example.com/media/a.jpg', focalX: 20, focalY: 80 }

describe('imagesPlugin', () => {
  it('the admin thumbnail is a Cloudflare crop around the focal point', () => {
    const config = run({ collections: [media, pages] }, { collections: ['media'], images })
    expect(thumbnailOf(config)({ doc })).toBe(
      'https://img.example.com/cdn-cgi/image/width=320,height=320,fit=cover,gravity=0.2x0.8,format=auto,onerror=redirect/media/a.jpg',
    )
    expect(config.collections?.find((c) => c.slug === 'pages')).toBe(pages)
  })

  it('takes a preset for the thumbnail, and upload: true', () => {
    const config = run(
      { collections: [{ slug: 'media', upload: true, fields: [] }] },
      { collections: ['media'], images, adminThumbnail: 'tiny' },
    )
    expect(thumbnailOf(config)({ doc })).toContain('/width=64,height=64,fit=cover,')
  })

  it('keeps an adminThumbnail the site already has', () => {
    const own = () => 'mine'
    const config = run(
      { collections: [{ ...media, upload: { adminThumbnail: own } }] },
      { collections: ['media'], images },
    )
    expect(thumbnailOf(config)).toBe(own)
  })

  it('no thumbnail without a url', () => {
    const config = run({ collections: [media] }, { collections: ['media'], images })
    expect(thumbnailOf(config)({ doc: {} })).toBeNull()
  })

  it('fails at startup for what it cannot serve', () => {
    // Not in the type of Payload 4.
    const upload: object = { imageSizes: [{ name: 'card', width: 800 }] }
    expect(() =>
      run({ collections: [{ ...media, upload }] }, { collections: ['media'], images }),
    ).toThrow('declares imageSizes')
    expect(() => run({ collections: [pages] }, { collections: ['pages'], images })).toThrow(
      'not an upload collection',
    )
    expect(() => run({ collections: [media] }, { collections: ['photos'], images })).toThrow(
      'no collection "photos"',
    )
    expect(() =>
      run(
        { collections: [media] },
        { collections: ['media'], images, adminThumbnail: { width: 0 } },
      ),
    ).toThrow(RangeError)
  })

  it('in development the thumbnail is the original', () => {
    const dev = createImages({ baseUrl: 'https://img.example.com', dev: true })
    const config = run({ collections: [media] }, { collections: ['media'], images: dev })
    expect(thumbnailOf(config)({ doc })).toBe(doc.url)
    expect(dev.url('/media/a.jpg', { width: 5 })).toBe('/media/a.jpg')
  })
})
