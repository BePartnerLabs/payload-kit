import { describe, expect, it } from 'vitest'
import { createCloudflareLoader } from './index.js'

describe('createCloudflareLoader', () => {
  const loader = createCloudflareLoader({ baseUrl: 'https://img.example.com', quality: 80 })

  it('asks Cloudflare for the width and quality next/image needs, in the best format', () => {
    expect(loader({ src: '/media/a.jpg', width: 640, quality: 75 })).toBe(
      'https://img.example.com/cdn-cgi/image/width=640,quality=75,format=auto,onerror=redirect/media/a.jpg',
    )
    expect(loader({ src: 'https://img.example.com/media/a.jpg', width: 1080 })).toBe(
      'https://img.example.com/cdn-cgi/image/width=1080,quality=80,format=auto,onerror=redirect/media/a.jpg',
    )
  })

  it('leaves images of other origins and SVGs alone', () => {
    expect(loader({ src: 'https://cdn.other.test/a.jpg', width: 640 })).toBe(
      'https://cdn.other.test/a.jpg',
    )
    expect(loader({ src: '/logo.svg', width: 640 })).toBe('/logo.svg')
  })

  it('in development returns the original, with the width Next checks for', () => {
    const dev = createCloudflareLoader({ baseUrl: 'https://img.example.com', dev: true })
    expect(dev({ src: '/media/a.jpg', width: 640 })).toBe('/media/a.jpg?width=640')
    expect(dev({ src: '/media/a.jpg?v=1', width: 640 })).toBe('/media/a.jpg?v=1&width=640')
  })
})
