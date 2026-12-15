import { S3Client } from '@aws-sdk/client-s3'
import { createPublicUploads } from '@be-partner-labs/payload-security/public-uploads'

// Fake bucket: signing works offline; uploads are not exercised in the sandbox.
export const uploads = createPublicUploads({
  client: new S3Client({
    region: 'auto',
    endpoint: 'https://s3.example.test',
    forcePathStyle: true,
    credentials: { accessKeyId: 'sandbox', secretAccessKey: 'sandbox' },
  }),
  bucket: 'private-uploads',
})
