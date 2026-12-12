import { createPathNormalizer } from '@be-partner-labs/payload-redirects'

// Shared by the redirects plugin and the proxy lookup, so both agree on the key.
export const paths = createPathNormalizer({ locales: ['en', 'es'], defaultLocale: 'en' })
