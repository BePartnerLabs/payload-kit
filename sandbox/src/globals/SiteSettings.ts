import { seasonsField } from '@be-partner-labs/payload-seasons'
import type { GlobalConfig } from 'payload'
import { seasons } from '../seasons'

// A global of the site, where payload-seasons adds its list.
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  fields: [{ name: 'announcement', type: 'text' }, seasonsField(seasons)],
}
