import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyticsPlugin } from '@be-partner-labs/payload-analytics'
import { imagesPlugin } from '@be-partner-labs/payload-cloudflare-images'
import { consentPlugin } from '@be-partner-labs/payload-consent'
import { redirectsPlugin } from '@be-partner-labs/payload-redirects'
import { anonymousReadCap } from '@be-partner-labs/payload-security'
import { seoPlugin } from '@be-partner-labs/payload-seo/plugin'
import { siteTextsPlugin } from '@be-partner-labs/payload-site-texts'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { buildConfig } from 'payload'
import { Customers } from './collections/Customers'
import { FormAttachments } from './collections/FormAttachments'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Submissions } from './collections/Submissions'
import { Users } from './collections/Users'
import { consent } from './consent'
import { consentRateLimit } from './consentRateLimit'
import { forms } from './forms'
import { SiteSettings } from './globals/SiteSettings'
import { images } from './images'
import { paths } from './paths'
import { siteTexts, siteTextsTabs } from './siteTexts'

const dirname = path.dirname(fileURLToPath(import.meta.url))

// Local sandbox to try payload-kit packages against a real Payload.
// Each package under test is registered in `plugins`.
export default buildConfig({
  secret: process.env.PAYLOAD_SECRET ?? '',
  admin: { user: Users.slug, importMap: { baseDir: dirname } },
  collections: [Users, Customers, Pages, Submissions, Media, FormAttachments],
  // payload-seasons: its list is a field of this global.
  globals: [SiteSettings],
  editor: lexicalEditor(),
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URL ?? `file:${path.resolve(dirname, '../sandbox.db')}` },
  }),
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  plugins: [
    redirectsPlugin({ collections: [Pages.slug], normalizePath: paths.normalizePath }),
    anonymousReadCap(),
    seoPlugin({ collections: [Pages.slug], siteUrl: 'http://localhost:3000', shareFields: true }),
    siteTextsPlugin({ texts: siteTexts, tabs: siteTextsTabs }),
    consentPlugin({ consent, rateLimit: consentRateLimit }),
    analyticsPlugin(),
    imagesPlugin({ collections: [Media.slug], images }),
    // payload-forms: no public create, submissions through POST /api/form-submissions/submit.
    formBuilderPlugin(forms),
  ],
})
