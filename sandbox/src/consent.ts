import { defineConsent } from '@be-partner-labs/payload-consent'

// Shared by the plugin, the server read and the banner (client): no server imports here.
export const consent = defineConsent({
  categories: ['analytics', 'marketing'],
  policyVersion: '2026-12',
})
