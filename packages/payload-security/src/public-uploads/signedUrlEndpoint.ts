import type { CollectionSlug, Endpoint } from 'payload'

export type SignedUrlEndpointOptions = {
  /** Collection the endpoint is mounted on. */
  collection: CollectionSlug
  /** Field holding the upload key. */
  keyField: string
  /** `signedUrl` from `createPublicUploads`. */
  signedUrl: (key: string) => Promise<string>
  /** Endpoint path. Default `/:id/file-url`. */
  path?: string
}

/**
 * `GET /api/<collection>/:id/file-url` → `{ url }`, a short-lived URL to the
 * private file. Needs a session, and reads the document **with the
 * collection's own access rules** (`overrideAccess: false`): whoever cannot
 * read the record cannot get its file.
 */
export const createSignedUrlEndpoint = ({
  collection,
  keyField,
  signedUrl,
  path = '/:id/file-url',
}: SignedUrlEndpointOptions): Omit<Endpoint, 'root'> => ({
  path,
  method: 'get',
  handler: async (req) => {
    if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

    const id = req.routeParams?.id
    if (typeof id !== 'string' && typeof id !== 'number') {
      return Response.json({ error: 'Missing id' }, { status: 400 })
    }

    const doc = (await req.payload.findByID({
      collection,
      id,
      depth: 0,
      overrideAccess: false,
      req,
    })) as Record<string, unknown>

    const key = doc[keyField]
    if (typeof key !== 'string' || key === '') {
      return Response.json({ error: 'No file' }, { status: 404 })
    }

    return Response.json({ url: await signedUrl(key) })
  },
})
