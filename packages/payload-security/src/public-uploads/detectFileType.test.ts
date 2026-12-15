import { describe, expect, it } from 'vitest'
import { detectFileType } from './detectFileType.js'

const bytes = (...head: number[]) => {
  const out = new Uint8Array(16)
  out.set(head)
  return out
}
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0))

describe('detectFileType', () => {
  it('detects by signature', () => {
    expect(detectFileType(bytes(...ascii('%PDF-1.7')))).toBe('application/pdf')
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
    expect(detectFileType(bytes(0x89, 0x50, 0x4e, 0x47))).toBe('image/png')
    expect(detectFileType(bytes(...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')))).toBe('image/webp')
    expect(detectFileType(bytes(0, 0, 0, 0, ...ascii('ftypheic')))).toBe('image/heic')
  })

  it('returns null for unknown, short or spoofed files', () => {
    expect(detectFileType(bytes(...ascii('<html>')))).toBeNull()
    expect(detectFileType(new Uint8Array([0xff, 0xd8, 0xff]))).toBeNull()
    expect(detectFileType(bytes(0, 0, 0, 0, ...ascii('ftypisom')))).toBeNull()
  })
})
