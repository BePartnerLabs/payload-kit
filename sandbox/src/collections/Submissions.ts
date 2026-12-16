import { createSignedUrlEndpoint } from '@be-partner-labs/payload-security/public-uploads'
import type { CollectionConfig } from 'payload'
import { uploads } from '../uploads'

// A record created by a public form; its file lives in the private bucket.
export const Submissions: CollectionConfig = {
  slug: 'submissions',
  fields: [{ name: 'attachmentKey', type: 'text' }],
  endpoints: [
    createSignedUrlEndpoint({
      collection: 'submissions',
      keyField: 'attachmentKey',
      signedUrl: uploads.signedUrl,
    }),
  ],
}
