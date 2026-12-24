import type { CollectionConfig } from 'payload'

// People with a session who are not admins, like the buyers of a store.
export const Customers: CollectionConfig = {
  slug: 'customers',
  auth: true,
  admin: { useAsTitle: 'email' },
  fields: [],
}
