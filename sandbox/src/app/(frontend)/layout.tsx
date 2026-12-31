import { SeasonScript } from '@be-partner-labs/payload-seasons/react'
import config from '@payload-config'
import { getPayload } from 'payload'
import type { ReactNode } from 'react'
import { seasons } from '../../seasons'

// Minimal public side of the sandbox, to try the packages' front-end pieces.
export default async function FrontendLayout({ children }: { children: ReactNode }) {
  const payload = await getPayload({ config })
  const settings = await payload.findGlobal({ slug: 'site-settings', overrideAccess: true })
  return (
    // SeasonScript sets data-season before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <SeasonScript seasons={seasons} value={settings.seasons} />
      </head>
      <body>{children}</body>
    </html>
  )
}
