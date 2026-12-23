import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyticsPlugin } from '@be-partner-labs/payload-analytics'
import { imagesPlugin } from '@be-partner-labs/payload-cloudflare-images'
import { consentPlugin } from '@be-partner-labs/payload-consent'
import { helloPlugin } from '@be-partner-labs/payload-hello'
import { redirectsPlugin } from '@be-partner-labs/payload-redirects'
import { anonymousReadCap } from '@be-partner-labs/payload-security'
import { seoPlugin } from '@be-partner-labs/payload-seo/plugin'
import { siteTextsPlugin } from '@be-partner-labs/payload-site-texts'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { buildConfig } from 'payload'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Submissions } from './collections/Submissions'
import { Users } from './collections/Users'
import { consent } from './consent'
import { consentRateLimit } from './consentRateLimit'
import { images } from './images'
import { paths } from './paths'
import { siteTexts, siteTextsTabs } from './siteTexts'

const dirname = path.dirname(fileURLToPath(import.meta.url))

// Local sandbox to try payload-kit packages against a real Payload.
// Each package under test is registered in `plugins`.
export default buildConfig({
  secret: process.env.PAYLOAD_SECRET ?? '',
  admin: { user: Users.slug, importMap: { baseDir: dirname } },
  collections: [Users, Pages, Submissions, Media],
  editor: lexicalEditor(),
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URL ?? `file:${path.resolve(dirname, '../sandbox.db')}` },
  }),
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  plugins: [
    helloPlugin({ collections: [Pages.slug] }),
    redirectsPlugin({ collections: [Pages.slug], normalizePath: paths.normalizePath }),
    anonymousReadCap(),
    seoPlugin({ collections: [Pages.slug], siteUrl: 'http://localhost:3000', shareFields: true }),
    siteTextsPlugin({ texts: siteTexts, tabs: siteTextsTabs }),
    consentPlugin({ consent, rateLimit: consentRateLimit }),
    analyticsPlugin(),
    imagesPlugin({ collections: [Media.slug], images }),
    // payload-forms validates submissions against these forms (its plugin wraps this one later).
    formBuilderPlugin({
      fields: { payment: false },
      // As a real site should: no public create (that's what payload-audit flags);
      // submissions go through payload-forms' endpoint (next PR).
      // Forms carry the notification e-mails: the page reads what it needs on the server.
      formOverrides: { access: { read: ({ req }) => Boolean(req.user) } },
      formSubmissionOverrides: {
        access: {
          create: () => false,
          read: ({ req }) => Boolean(req.user),
          update: ({ req }) => Boolean(req.user),
          delete: ({ req }) => Boolean(req.user),
        },
      },
    }),
  ],
})
