import { GetObjectCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { type DetectedType, detectFileType, EXTENSIONS, IMAGE_TYPES } from './detectFileType.js'

/** What a multipart `formData.get()` returns for a file, without relying on `instanceof File`. */
export type FileLike = { name: string; size: number; arrayBuffer(): Promise<ArrayBuffer> }

/**
 * Duck-typed: the `File` a real request produces and the one a test builds
 * can come from different realms, so `instanceof File` is unreliable.
 */
export const isFileLike = (value: unknown): value is FileLike =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as FileLike).arrayBuffer === 'function' &&
  typeof (value as FileLike).size === 'number' &&
  typeof (value as FileLike).name === 'string'

export type PublicUploadsOptions = {
  /** An S3-compatible client (S3, R2…) built by the site. */
  client: S3Client
  /** A bucket with **no public access**. Never the media bucket. */
  bucket: string
  /** Default 8 MB. */
  maxBytes?: number
  /** Types checked against the file's bytes. Default: JPEG, PNG, WEBP, HEIC. */
  allowedTypes?: DetectedType[]
  /** Lifetime of a signed URL. Default 15 minutes. */
  urlTtlSeconds?: number
  /** Optional key prefix, e.g. `claims/`. */
  keyPrefix?: string
}

export type AcceptedUpload = {
  ok: true
  /** Store this on the owning record; it is the only reference to the file. */
  key: string
  mimeType: DetectedType
  /** As sent by the visitor: display only, never used for the key. */
  filename: string
  size: number
}

export type RejectedUpload = { ok: false; code: 'empty' | 'too-large' | 'type-not-allowed' }

/**
 * Files uploaded by anyone (public forms) go to their own private bucket,
 * apart from the CMS media: what a visitor sends never gets a public URL or
 * lands next to the site's own assets.
 *
 * - `accept` checks size and the real type (from the bytes), then stores the
 *   file under a random key with the extension of the detected type.
 * - `signedUrl` mints a short-lived URL. Call it only after checking access,
 *   e.g. from `createSignedUrlEndpoint`: anyone holding the URL can open it.
 * - `download` returns the bytes, for integrations that take attachments.
 */
export const createPublicUploads = ({
  client,
  bucket,
  maxBytes = 8 * 1024 * 1024,
  allowedTypes = IMAGE_TYPES,
  urlTtlSeconds = 15 * 60,
  keyPrefix = '',
}: PublicUploadsOptions) => {
  const accept = async (file: FileLike): Promise<AcceptedUpload | RejectedUpload> => {
    if (file.size === 0) return { ok: false, code: 'empty' }
    if (file.size > maxBytes) return { ok: false, code: 'too-large' }

    const bytes = new Uint8Array(await file.arrayBuffer())
    const mimeType = detectFileType(bytes)
    if (!mimeType || !allowedTypes.includes(mimeType))
      return { ok: false, code: 'type-not-allowed' }

    const key = `${keyPrefix}${globalThis.crypto.randomUUID()}.${EXTENSIONS[mimeType]}`
    await client.send(
      new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: mimeType }),
    )
    return { ok: true, key, mimeType, filename: file.name || 'upload', size: file.size }
  }

  const signedUrl = (key: string): Promise<string> =>
    getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), {
      expiresIn: urlTtlSeconds,
    })

  const download = async (key: string): Promise<{ bytes: Uint8Array; contentType: string }> => {
    const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    if (!result.Body) throw new Error(`Empty object: ${key}`)
    return {
      bytes: await result.Body.transformToByteArray(),
      contentType: result.ContentType ?? 'application/octet-stream',
    }
  }

  return { accept, signedUrl, download, maxBytes, allowedTypes }
}

export type PublicUploads = ReturnType<typeof createPublicUploads>
