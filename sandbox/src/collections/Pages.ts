import type { CollectionConfig } from 'payload'

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: { useAsTitle: 'title' },
  // Public content, like a real site: anyone can read it through the API.
  // Payload 4 keeps versions by default and lets whoever reads the page read them.
  access: { read: () => true, readVersions: ({ req }) => Boolean(req.user) },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    { name: 'content', type: 'richText' },
    { name: 'related', type: 'relationship', relationTo: 'pages', hasMany: true },
  ],
}
