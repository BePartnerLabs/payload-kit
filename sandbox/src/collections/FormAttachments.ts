import os from 'node:os'
import path from 'node:path'
import { DEFAULT_ATTACHMENT_TYPES } from '@be-partner-labs/payload-forms'
import type { CollectionConfig } from 'payload'

// Files sent with forms: personal data, so private. payload-forms refuses to
// store attachments in a collection an anonymous visitor can read.
export const FormAttachments: CollectionConfig = {
  slug: 'form-attachments',
  access: { read: ({ req }) => Boolean(req.user) },
  upload: {
    staticDir: path.join(os.tmpdir(), 'payload-kit-sandbox-form-attachments'),
    mimeTypes: DEFAULT_ATTACHMENT_TYPES,
  },
  fields: [],
}
