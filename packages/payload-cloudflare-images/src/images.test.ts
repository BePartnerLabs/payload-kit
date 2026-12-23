import { describe, expect, it } from 'vitest'
import { createImages, definePresets, focalGravity } from './index.js'

const images = createImages({
  baseUrl: 'https://img.example.com',
  presets: {
    card: { width: 800, height: 600, fit: 'cover' },
    hero: { width: 1600, quality: 70 },
  },
})

const photo = {
  url: 'https://img.example.com/media/photo.jpg',
  mimeType: 'image/jpeg',
  focalX: 30,
  focalY: 60,
}

describe('focalGravity', () => {
  it('turns the focal point of the admin into Cloudflare gravity', () => {
    expect(focalGravity(photo)).toEqual({ x: 0.3, y: 0.6 })
    expect(focalGravity({ focalX: 33.4, focalY: 120 })).toEqual({ x: 0.33, y: 1 })
  })

  it('none for the center or without a focal point', () => {
    expect(focalGravity({ focalX: 50, focalY: 50 })).toBeUndefined()
    expect(focalGravity({ focalX: null, focalY: 20 })).toBeUndefined()
    expect(focalGravity({})).toBeUndefined()
  })
})

describe('createImages', () => {
  it('crops a media document around its focal point', () => {
    expect(images.url(photo, 'card')).toBe(
      'https://img.example.com/cdn-cgi/image/width=800,height=600,fit=cover,gravity=0.3x0.6,format=auto,onerror=redirect/media/photo.jpg',
    )
  })

  it('a preset or the options win over the focal point; overrides win over the preset', () => {
    expect(images.url(photo, { width: 100, fit: 'crop', gravity: 'face' })).toContain(
      'gravity=face',
    )
    expect(images.url(photo, 'hero', { quality: 90, format: 'webp' })).toBe(
      'https://img.example.com/cdn-cgi/image/width=1600,quality=90,format=webp,onerror=redirect/media/photo.jpg',
    )
  })

  it('takes a plain URL', () => {
    expect(images.url('/media/a.jpg', 'hero')).toBe(
      'https://img.example.com/cdn-cgi/image/width=1600,quality=70,format=auto,onerror=redirect/media/a.jpg',
    )
  })

  it('nothing for an unpopulated relation; an SVG as it is', () => {
    expect(images.url(12, 'card')).toBeUndefined()
    expect(images.url(null, 'card')).toBeUndefined()
    expect(images.url({ url: null }, 'card')).toBeUndefined()
    expect(images.url({ url: '/media/logo', mimeType: 'image/svg+xml' }, 'card')).toBe(
      '/media/logo',
    )
  })

  it('fails for an unknown preset', () => {
    expect(() => images.url(photo, 'banner' as never)).toThrow('unknown preset "banner"')
  })

  it('defaults can be replaced', () => {
    const plain = createImages({ baseUrl: 'https://img.example.com', defaults: {} })
    expect(plain.url('/a.jpg', { width: 5 })).toBe(
      'https://img.example.com/cdn-cgi/image/width=5,onerror=redirect/a.jpg',
    )
  })
})

describe('definePresets', () => {
  it('fails at startup with the name of the wrong preset', () => {
    expect(() => definePresets({ thumb: { width: 0 } })).toThrow('preset "thumb"')
    expect(() =>
      createImages({ baseUrl: 'https://x.test', presets: { a: { quality: 300 } } }),
    ).toThrow(RangeError)
  })
})
