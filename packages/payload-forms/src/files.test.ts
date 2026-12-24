import { describe, expect, it } from 'vitest'
import { matchesMimeType, sniffMimeType } from './index.js'

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part,
    ),
  )

describe('sniffMimeType', () => {
  it('knows the type by the first bytes, whatever the name says', () => {
    expect(sniffMimeType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(sniffMimeType(bytes([0x89], 'PNG', [0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png')
    expect(sniffMimeType(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 '))).toBe('image/webp')
    expect(sniffMimeType(bytes('GIF89a'))).toBe('image/gif')
    expect(sniffMimeType(bytes('%PDF-1.7'))).toBe('application/pdf')
    expect(sniffMimeType(bytes([0, 0, 0, 0x18], 'ftypheic'))).toBe('image/heic')
    expect(sniffMimeType(bytes('<script>alert(1)</script>'))).toBeUndefined()
    expect(sniffMimeType(new Uint8Array())).toBeUndefined()
  })
})

describe('matchesMimeType', () => {
  it('takes exact types, families and anything', () => {
    expect(matchesMimeType('image/png', ['image/*'])).toBe(true)
    expect(matchesMimeType('image/png', ['image/png'])).toBe(true)
    expect(matchesMimeType('application/pdf', ['image/*'])).toBe(false)
    expect(matchesMimeType('application/pdf', ['*'])).toBe(true)
  })
})
