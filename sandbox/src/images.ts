import { createImages } from '@be-partner-labs/payload-cloudflare-images'

// The zone that serves the media; a real site passes its own (img.example.com).
export const images = createImages({
  baseUrl: 'https://img.example.test',
  presets: {
    card: { width: 800, height: 600, fit: 'cover' },
    thumb: { width: 160, height: 160, fit: 'cover', quality: 70 },
  },
})
