import { describe, expect, it } from 'vitest'
import { createMetadata } from './metadata.js'

const { generateMeta, mergeOpenGraph } = createMetadata({
  siteName: 'Acme',
  serverUrl: 'https://acme.test',
  defaultImage: { url: '/og-default.png', width: 1200, height: 630 },
  defaultDescription: 'Default description.',
})

describe('title', () => {
  it('is the site name when there is nothing else', () => {
    expect(generateMeta({ doc: null }).title).toBe('Acme')
    expect(generateMeta({ doc: { meta: { title: '' } } }).title).toBe('Acme')
  })

  it('cascades meta.title, title, name', () => {
    expect(generateMeta({ doc: { title: 'T', name: 'N', meta: { title: 'M' } } }).title).toBe(
      'M | Acme',
    )
    expect(generateMeta({ doc: { title: 'T', name: 'N', meta: { title: '' } } }).title).toBe(
      'T | Acme',
    )
    expect(generateMeta({ doc: { name: 'N' } }).title).toBe('N | Acme')
  })

  it('does not repeat a site name the editor typed', () => {
    expect(generateMeta({ doc: { meta: { title: 'Gamma | acme ' } } }).title).toBe('Gamma | Acme')
  })

  it('keeps a title that only ends with the name, without the separator', () => {
    expect(generateMeta({ doc: { title: 'Visit Acme' } }).title).toBe('Visit Acme | Acme')
  })

  it('honours a custom separator', () => {
    const meta = createMetadata({
      siteName: 'Acme',
      serverUrl: 'https://acme.test',
      separator: ' — ',
    })
    expect(meta.generateMeta({ doc: { title: 'Hi — Acme' } }).title).toBe('Hi — Acme')
  })
})

describe('open graph', () => {
  it('uses the share fields when present, else the search ones', () => {
    const doc = { meta: { title: 'M', description: 'D', ogTitle: ' Share ', ogDescription: 'SD' } }
    expect(generateMeta({ doc }).openGraph).toMatchObject({ title: 'Share', description: 'SD' })
    expect(
      generateMeta({ doc: { meta: { title: 'M', description: 'D' } } }).openGraph,
    ).toMatchObject({
      title: 'M | Acme',
      description: 'D',
    })
  })

  it('cascades the image: og size, original, fallback, default', () => {
    const og = (image: unknown, fallbackImage?: unknown) =>
      generateMeta({
        doc: { meta: { image: image as never } },
        fallbackImage: fallbackImage as never,
      }).openGraph?.images
    expect(og({ url: '/a.png', sizes: { og: { url: '/a-og.png' } } })).toEqual([
      { url: 'https://acme.test/a-og.png' },
    ])
    expect(og({ url: 'https://cdn.test/a.png' })).toEqual([{ url: 'https://cdn.test/a.png' }])
    expect(og(null, { url: '/hero.png' })).toEqual([{ url: 'https://acme.test/hero.png' }])
    expect(og(42)).toEqual([{ url: 'https://acme.test/og-default.png', width: 1200, height: 630 }])
  })

  it('points og:url at the page, not the home', () => {
    expect(generateMeta({ doc: null, path: '/es/x' }).openGraph).toMatchObject({ url: '/es/x' })
    expect(generateMeta({ doc: null }).openGraph).toMatchObject({ url: '/' })
  })

  it('marks articles with their dates', () => {
    const og = generateMeta({
      doc: null,
      article: { publishedTime: '2026-01-01', modifiedTime: null },
    }).openGraph
    expect(og).toMatchObject({ type: 'article', publishedTime: '2026-01-01' })
    expect(og).not.toHaveProperty('modifiedTime')
  })

  it('is a website with the defaults otherwise', () => {
    expect(generateMeta({ doc: null }).openGraph).toMatchObject({
      type: 'website',
      siteName: 'Acme',
      description: 'Default description.',
    })
  })
})

describe('alternates', () => {
  it('only when given', () => {
    expect(generateMeta({ doc: null })).not.toHaveProperty('alternates')
    expect(
      generateMeta({ doc: null, path: '/x', languages: { en: '/x', es: '/es/x' } }).alternates,
    ).toEqual({ canonical: '/x', languages: { en: '/x', es: '/es/x' } })
  })
})

describe('mergeOpenGraph', () => {
  it('replaces images instead of merging them', () => {
    expect(mergeOpenGraph({ images: [{ url: '/x.png' }] }).images).toEqual([{ url: '/x.png' }])
    expect(mergeOpenGraph().images).toEqual([
      { url: 'https://acme.test/og-default.png', width: 1200, height: 630 },
    ])
  })
})
