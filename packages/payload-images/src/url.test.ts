import { describe, expect, it } from 'vitest'
import { cloudflareImageUrl, serialize } from './index.js'

const base = { baseUrl: 'https://img.example.com/' }

describe('cloudflareImageUrl', () => {
  it('builds the transformation URL of a path of the zone', () => {
    expect(cloudflareImageUrl('/media/photo.jpg', { width: 800, format: 'auto' }, base)).toBe(
      'https://img.example.com/cdn-cgi/image/width=800,format=auto,onerror=redirect/media/photo.jpg',
    )
    expect(cloudflareImageUrl('media/photo.jpg', { width: 800 }, base)).toBe(
      'https://img.example.com/cdn-cgi/image/width=800,onerror=redirect/media/photo.jpg',
    )
  })

  it('takes an absolute URL of the same zone', () => {
    expect(cloudflareImageUrl('https://IMG.example.com/media/a.png?v=2', { width: 10 }, base)).toBe(
      'https://img.example.com/cdn-cgi/image/width=10,onerror=redirect/media/a.png?v=2',
    )
  })

  it('leaves alone what it should not transform', () => {
    for (const src of [
      'https://other.example.com/a.jpg',
      'data:image/png;base64,AAAA',
      'blob:https://img.example.com/1',
      '/logo.svg',
      '/logo.SVG?v=1',
      '',
    ]) {
      expect(cloudflareImageUrl(src, { width: 10 }, base)).toBe(src)
    }
  })

  it('without options or with fallbackToOriginal false', () => {
    expect(cloudflareImageUrl('/a.jpg', {}, base)).toBe('https://img.example.com/a.jpg')
    expect(cloudflareImageUrl('/a.jpg', { width: 5 }, { ...base, fallbackToOriginal: false })).toBe(
      'https://img.example.com/cdn-cgi/image/width=5/a.jpg',
    )
  })

  it('does not transform a transformation twice', () => {
    const once = cloudflareImageUrl('/a.jpg', { width: 5 }, base)
    expect(cloudflareImageUrl(once, { width: 9 }, base)).toBe(once)
  })
})

describe('serialize', () => {
  it('always in the same order, whatever the order of the keys', () => {
    expect(
      serialize({
        format: 'auto',
        quality: 80,
        gravity: { x: 0.3, y: 0.6 },
        fit: 'cover',
        dpr: 2,
        height: 600,
        width: 800,
      }),
    ).toEqual([
      'width=800',
      'height=600',
      'dpr=2',
      'fit=cover',
      'gravity=0.3x0.6',
      'quality=80',
      'format=auto',
    ])
  })

  it('sends gravity only when the image is cropped', () => {
    expect(serialize({ width: 5, gravity: 'face' })).toEqual(['width=5'])
    expect(serialize({ width: 5, fit: 'crop', gravity: 'face' })).toEqual([
      'width=5',
      'fit=crop',
      'gravity=face',
    ])
  })

  it('rounds gravity and drops dpr 1', () => {
    expect(serialize({ fit: 'cover', gravity: { x: 0.333333, y: 1 }, dpr: 1 })).toEqual([
      'fit=cover',
      'gravity=0.33x1',
    ])
  })

  it('accepts a perceptual quality', () => {
    expect(serialize({ quality: 'medium-high' })).toEqual(['quality=medium-high'])
  })

  it('ignores keys it does not know', () => {
    expect(serialize({ width: 5, trim: 'x' } as never)).toEqual(['width=5'])
  })

  it('refuses what Cloudflare would refuse', () => {
    for (const bad of [
      { width: 0 },
      { width: 10.5 },
      { height: -1 },
      { dpr: 3 },
      { quality: 0 },
      { quality: 101 },
      { quality: 'best' },
      { fit: 'fill' },
      { format: 'png' },
      { gravity: 'center' },
      { fit: 'cover', gravity: { x: 1.2, y: 0 } },
    ]) {
      expect(() => serialize(bad as never), JSON.stringify(bad)).toThrow(RangeError)
    }
  })
})
