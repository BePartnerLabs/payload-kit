import os from 'node:os'
import path from 'node:path'
import type { CollectionConfig } from 'payload'

// Site images. No imageSizes: Cloudflare makes the sizes (payload-cloudflare-images);
// the focal point the editor picks becomes the crop's gravity.
export const Media: CollectionConfig = {
  slug: 'media',
  upload: {
    staticDir: path.join(os.tmpdir(), 'payload-kit-sandbox-media'),
    mimeTypes: ['image/*'],
    focalPoint: true,
  },
  fields: [{ name: 'alt', type: 'text' }],
}
