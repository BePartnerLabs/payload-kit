import type { Config } from 'payload'
import { describe, expect, it } from 'vitest'
import { defaultGenerateTitle, seoPlugin, shareFields } from './index.js'

const call = (fn: unknown, doc: unknown, slug = 'pages') =>
  (fn as (args: unknown) => unknown)({ doc, collectionConfig: { slug } })

const run = async (plugin: ReturnType<typeof seoPlugin>) => {
  const config = await plugin({
    collections: [{ slug: 'pages', fields: [{ name: 'title', type: 'text' }] }],
  } as unknown as Config)
  const fields = config.collections?.[0]?.fields ?? []
  return JSON.stringify(fields)
}

describe('defaultGenerateTitle', () => {
  it('uses title, then name, without the site name', () => {
    expect(call(defaultGenerateTitle, { title: 'T', name: 'N' })).toBe('T')
    expect(call(defaultGenerateTitle, { name: 'N' })).toBe('N')
    expect(call(defaultGenerateTitle, {})).toBe('')
  })
})

describe('shareFields', () => {
  it('builds localized ogTitle and ogDescription with overridable labels', () => {
    const [title, description] = shareFields({ ogTitle: { label: { es: 'Título' } } })
    expect(title).toMatchObject({
      name: 'ogTitle',
      type: 'text',
      localized: true,
      label: { es: 'Título' },
    })
    expect(description).toMatchObject({ name: 'ogDescription', type: 'textarea' })
  })
})

describe('seoPlugin', () => {
  it('adds the share fields only when asked', async () => {
    const base = { collections: ['pages'], siteUrl: 'https://acme.test' }
    expect(await run(seoPlugin(base))).not.toContain('ogTitle')
    expect(await run(seoPlugin({ ...base, shareFields: true }))).toContain('ogTitle')
  })
})
