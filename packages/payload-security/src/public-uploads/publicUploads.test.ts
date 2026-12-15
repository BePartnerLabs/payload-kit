import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { describe, expect, it, vi } from 'vitest'
import { createPublicUploads, isFileLike } from './publicUploads.js'

const client = new S3Client({
  region: 'auto',
  endpoint: 'https://s3.example.test',
  forcePathStyle: true,
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
})

const png = new Uint8Array(32)
png.set([0x89, 0x50, 0x4e, 0x47])
const file = (data: Uint8Array, name = 'photo.exe', size = data.length) => ({
  name,
  size,
  arrayBuffer: async () => data.slice().buffer,
})

const setup = (options: Partial<Parameters<typeof createPublicUploads>[0]> = {}) => {
  vi.restoreAllMocks()
  const send = vi.spyOn(client, 'send').mockResolvedValue({} as never)
  return { send, uploads: createPublicUploads({ client, bucket: 'private', ...options }) }
}

describe('createPublicUploads.accept', () => {
  it('stores an allowed file under a random key with the detected extension', async () => {
    const { send, uploads } = setup({ keyPrefix: 'forms/' })
    const result = await uploads.accept(file(png))

    expect(result).toMatchObject({ ok: true, mimeType: 'image/png', filename: 'photo.exe' })
    if (!result.ok) throw new Error('rejected')
    expect(result.key).toMatch(/^forms\/[0-9a-f-]{36}\.png$/)
    const command = send.mock.calls[0]?.[0] as PutObjectCommand
    expect(command).toBeInstanceOf(PutObjectCommand)
    expect(command.input).toMatchObject({
      Bucket: 'private',
      Key: result.key,
      ContentType: 'image/png',
    })
  })

  it('rejects by size before reading, and by real type', async () => {
    const { send, uploads } = setup({ maxBytes: 10 })
    expect(await uploads.accept(file(png))).toEqual({ ok: false, code: 'too-large' })
    expect(await uploads.accept(file(new Uint8Array(0)))).toEqual({ ok: false, code: 'empty' })
    expect(send).not.toHaveBeenCalled()

    const pdf = new Uint8Array(32)
    pdf.set([0x25, 0x50, 0x44, 0x46])
    const images = setup().uploads
    expect(await images.accept(file(pdf, 'cv.png'))).toEqual({
      ok: false,
      code: 'type-not-allowed',
    })
    expect(
      await setup({ allowedTypes: ['application/pdf'] }).uploads.accept(file(pdf)),
    ).toMatchObject({
      ok: true,
      mimeType: 'application/pdf',
    })
  })
})

describe('createPublicUploads.signedUrl', () => {
  it('signs a GET that expires', async () => {
    const { uploads } = setup({ urlTtlSeconds: 600 })
    const url = new URL(await uploads.signedUrl('forms/a.png'))
    expect(url.pathname).toBe('/private/forms/a.png')
    expect(url.searchParams.get('X-Amz-Expires')).toBe('600')
  })
})

describe('isFileLike', () => {
  it('accepts file-shaped values only', () => {
    expect(isFileLike(file(png))).toBe(true)
    expect(isFileLike('photo.png')).toBe(false)
    expect(isFileLike(null)).toBe(false)
  })
})
