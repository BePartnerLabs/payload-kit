import { createJsonLd, jsonLdString } from '@be-partner-labs/payload-seo'
import { createMetadata } from '@be-partner-labs/payload-seo/next'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-seo with real Payload documents', () => {
  it('builds an article from a page and serializes it safely', async () => {
    const page = await payload.create({
      overrideAccess: true,
      collection: 'pages',
      data: { title: 'Hello </script>', slug: 'seo-hello' },
    })
    const ld = createJsonLd({ name: 'Sandbox', url: 'http://localhost:3000' })

    const article = ld.article({
      path: `/${page.slug}`,
      headline: page.title,
      datePublished: page.createdAt,
      dateModified: page.updatedAt,
    })

    expect(article).toMatchObject({
      url: 'http://localhost:3000/seo-hello',
      headline: 'Hello </script>',
      datePublished: page.createdAt,
    })
    expect(jsonLdString(article)).not.toContain('</script>')
  })

  it('reads the plugin meta fields into Next metadata', async () => {
    const page = await payload.create({
      overrideAccess: true,
      collection: 'pages',
      data: {
        title: 'About',
        slug: 'seo-about',
        meta: { title: 'About us | Sandbox', description: 'Who we are', ogTitle: 'Meet us' },
      },
    })
    const { generateMeta } = createMetadata({
      siteName: 'Sandbox',
      serverUrl: 'http://localhost:3000',
    })

    const meta = generateMeta({ doc: page, path: '/seo-about' })

    expect(meta.title).toBe('About us | Sandbox')
    expect(meta.description).toBe('Who we are')
    expect(meta.openGraph).toMatchObject({
      title: 'Meet us',
      description: 'Who we are',
      url: '/seo-about',
    })
  })
})
