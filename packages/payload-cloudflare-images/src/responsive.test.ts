import { describe, expect, it } from 'vitest'
import { createImages, scaleToWidth, snapWidth } from './index.js'
import { loaderFor } from './next/index.js'

const images = createImages({
  baseUrl: 'https://img.example.com',
  presets: {
    card: { width: 800, height: 600, fit: 'cover' },
    hero: { width: 1600 },
    tall: { height: 900 },
  },
  widths: [320, 640, 960, 1280, 1920],
})
const photo = {
  url: 'https://img.example.com/media/p.jpg',
  mimeType: 'image/jpeg',
  width: 1500,
  height: 1000,
  focalX: 30,
  focalY: 60,
}
const cf = (opts: string) =>
  `https://img.example.com/cdn-cgi/image/${opts},format=auto,onerror=redirect/media/p.jpg`

describe('scaleToWidth', () => {
  it('keeps the ratio, or drops a height it cannot scale', () => {
    expect(scaleToWidth({ width: 800, height: 600, fit: 'cover' }, 400)).toEqual({
      width: 400,
      height: 300,
      fit: 'cover',
    })
    expect(scaleToWidth({ height: 900 }, 400)).toEqual({ width: 400 })
  })
})

describe('srcSet', () => {
  it('the same crop at each width, up to twice the preset and the original', () => {
    expect(images.srcSet(photo, 'card')).toBe(
      [
        `${cf('width=320,height=240,fit=cover,gravity=0.3x0.6')} 320w`,
        `${cf('width=640,height=480,fit=cover,gravity=0.3x0.6')} 640w`,
        `${cf('width=960,height=720,fit=cover,gravity=0.3x0.6')} 960w`,
        `${cf('width=1280,height=960,fit=cover,gravity=0.3x0.6')} 1280w`,
      ].join(', '),
    )
  })

  it('a URL without dimensions uses every width up to twice the preset', () => {
    expect(images.srcSet('/media/p.jpg', 'hero')?.split(', ')).toHaveLength(5)
  })

  it('at least one width when the original is smaller than all', () => {
    expect(images.srcSet({ ...photo, width: 200 }, 'hero')).toBe(`${cf('width=200')} 200w`)
  })

  it('none for an SVG, a video, an unpopulated relation or in dev', () => {
    expect(images.srcSet({ ...photo, mimeType: 'image/svg+xml' }, 'card')).toBeUndefined()
    expect(images.srcSet({ ...photo, mimeType: 'video/mp4' }, 'card')).toBeUndefined()
    expect(images.srcSet(4, 'card')).toBeUndefined()
    const dev = createImages({ baseUrl: 'https://img.example.com', dev: true })
    expect(dev.srcSet(photo, { width: 400 })).toBeUndefined()
  })
})

describe('url with a video', () => {
  it('leaves a video of the media collection as it is', () => {
    const clip = { url: 'https://img.example.com/media/a.mp4', mimeType: 'video/mp4' }
    expect(images.url(clip, 'card')).toBe(clip.url)
  })
})

describe('attributes', () => {
  it('src, srcSet and the size of the crop', () => {
    const attrs = images.attributes(photo, 'card')
    expect(attrs?.src).toBe(cf('width=800,height=600,fit=cover,gravity=0.3x0.6'))
    expect(attrs?.srcSet).toContain('640w')
    expect(attrs).toMatchObject({ width: 800, height: 600 })
  })

  it('without a crop, the ratio of the original, never larger than it', () => {
    expect(images.attributes(photo, 'hero')).toMatchObject({ width: 1500, height: 1000 })
    expect(images.attributes(photo, { width: 600 })).toMatchObject({ width: 600, height: 400 })
    expect(images.attributes('/x.jpg', 'tall')).not.toHaveProperty('width')
  })

  it('nothing for an unpopulated relation', () => {
    expect(images.attributes(null, 'card')).toBeUndefined()
  })
})

describe('snapWidth', () => {
  it('rounds up to the nearest width of the list, or the largest', () => {
    expect(snapWidth(641)).toBe(960)
    expect(snapWidth(640)).toBe(640)
    expect(snapWidth(5000)).toBe(1920)
    expect(snapWidth(10, [300, 100])).toBe(100)
    expect(images.snap(700)).toBe(960)
  })
})

describe('loaderFor', () => {
  it('applies the crop and focal point at the width next/image asks for', () => {
    const loader = loaderFor(images, photo, 'card')
    expect(loader({ src: photo.url, width: 640, quality: 75 })).toBe(
      'https://img.example.com/cdn-cgi/image/width=640,height=480,fit=cover,gravity=0.3x0.6,quality=75,format=auto,onerror=redirect/media/p.jpg',
    )
  })

  it('falls back to the src for an unpopulated relation', () => {
    const loader = loaderFor(images, 7, { width: 100 })
    expect(loader({ src: '/media/p.jpg', width: 640 })).toBe(
      'https://img.example.com/cdn-cgi/image/width=640,format=auto,onerror=redirect/media/p.jpg',
    )
  })
})
