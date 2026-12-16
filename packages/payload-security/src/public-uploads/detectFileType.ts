export type DetectedType =
  | 'application/pdf'
  | 'image/heic'
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'

/** Images a public form usually accepts. */
export const IMAGE_TYPES: DetectedType[] = ['image/jpeg', 'image/png', 'image/webp', 'image/heic']

export const EXTENSIONS: Record<DetectedType, string> = {
  'application/pdf': 'pdf',
  'image/heic': 'heic',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const HEIC_BRANDS = ['heic', 'heix', 'mif1', 'msf1', 'heim', 'heis', 'hevc', 'hevx']

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte)

/**
 * The real type, from the file's first bytes. Never trust the filename
 * extension or `File.type`: both come from the client. Detecting a type is not
 * allowing it; callers check against their own list.
 */
export const detectFileType = (bytes: Uint8Array): DetectedType | null => {
  if (bytes.length < 12) return null
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return 'application/pdf' // %PDF
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return 'image/png'
  // RIFF....WEBP
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'image/webp'
  }
  // ISO BMFF "ftyp" box with a HEIC-family brand
  if (startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4)) {
    const brand = String.fromCharCode(bytes[8] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0, bytes[11] ?? 0)
    if (HEIC_BRANDS.includes(brand)) return 'image/heic'
  }
  return null
}
