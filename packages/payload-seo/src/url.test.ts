import { describe, expect, it } from 'vitest'
import { absoluteUrl, jsonLdString } from './url.js'

describe('absoluteUrl', () => {
  it('prefixes relative paths', () => {
    expect(absoluteUrl('/media/a.png', 'https://example.com')).toBe(
      'https://example.com/media/a.png',
    )
  })

  it('leaves absolute URLs alone', () => {
    expect(absoluteUrl('https://cdn.example.net/a.png', 'https://example.com')).toBe(
      'https://cdn.example.net/a.png',
    )
  })

  it('joins with exactly one slash', () => {
    expect(absoluteUrl('a.png', 'https://example.com/')).toBe('https://example.com/a.png')
    expect(absoluteUrl('/a.png', 'https://example.com/')).toBe('https://example.com/a.png')
  })
})

describe('jsonLdString', () => {
  it('cannot close the script tag', () => {
    const out = jsonLdString({ name: '</script><script>alert(1)</script>' })
    expect(out).not.toContain('<')
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' })
  })
})
