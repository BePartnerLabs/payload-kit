import { describe, expect, it } from 'vitest'
import { createJsonLd } from './jsonLd.js'

const ld = createJsonLd({ name: 'Acme', url: 'https://acme.test/', logo: '/logo.png' })

describe('organization', () => {
  it('has the basics and no empty fields', () => {
    expect(ld.organization()).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Acme',
      url: 'https://acme.test',
      logo: 'https://acme.test/logo.png',
    })
  })

  it('adds address only with street and city', () => {
    expect(
      ld.organization({ address: { addressRegion: 'FL', addressCountry: 'US' } }),
    ).not.toHaveProperty('address')
    expect(
      ld.organization({
        address: { streetAddress: '1 Main St', addressLocality: 'Miami', postalCode: null },
      }).address,
    ).toEqual({ '@type': 'PostalAddress', streetAddress: '1 Main St', addressLocality: 'Miami' })
  })

  it('builds sameAs and the contact point', () => {
    const org = ld.organization({
      socialUrls: ['https://x.test/acme', null, ''],
      email: 'hi@acme.test',
      contactType: 'sales',
    })
    expect(org.sameAs).toEqual(['https://x.test/acme'])
    expect(org.contactPoint).toEqual({
      '@type': 'ContactPoint',
      email: 'hi@acme.test',
      contactType: 'sales',
    })
  })
})

describe('website', () => {
  it('adds the search action only when asked', () => {
    expect(ld.website()).not.toHaveProperty('potentialAction')
    expect(
      ld.website({ searchPath: '/search?q={search_term_string}' }).potentialAction,
    ).toMatchObject({
      target: 'https://acme.test/search?q={search_term_string}',
    })
  })
})

describe('article', () => {
  it('omits what is missing and falls back dateModified to datePublished', () => {
    const article = ld.article({
      path: '/news/hello',
      headline: 'Hello',
      datePublished: '2026-01-01',
      authors: ['Ana', null],
      imageUrl: '/media/hello.png',
    })
    expect(article).toMatchObject({
      '@type': 'Article',
      headline: 'Hello',
      image: 'https://acme.test/media/hello.png',
      dateModified: '2026-01-01',
      author: [{ '@type': 'Person', name: 'Ana' }],
      url: 'https://acme.test/news/hello',
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://acme.test/news/hello' },
    })
    expect(article).not.toHaveProperty('description')
  })

  it('uses the given schema type', () => {
    expect(ld.article({ path: '/n', schemaType: 'NewsArticle' })['@type']).toBe('NewsArticle')
  })
})

describe('collectionList', () => {
  it('lists items with positions and their own type', () => {
    const list = ld.collectionList({
      path: '/news',
      name: 'News',
      items: [
        { path: '/news/a', headline: 'A', schemaType: 'NewsArticle' },
        { path: '/news/b', headline: 'B' },
      ],
    })
    expect(list.mainEntity).toMatchObject({
      numberOfItems: 2,
      itemListElement: [
        { position: 1, url: 'https://acme.test/news/a', item: { '@type': 'NewsArticle' } },
        { position: 2, item: { '@type': 'Article', headline: 'B' } },
      ],
    })
  })
})

describe('breadcrumb, faqPage, service', () => {
  it('breadcrumb items are absolute', () => {
    expect(ld.breadcrumb([{ name: 'Home', path: '/' }]).itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://acme.test/' },
    ])
  })

  it('faqPage maps questions to answers', () => {
    expect(ld.faqPage([{ question: 'Q?', answer: 'A.' }]).mainEntity).toEqual([
      { '@type': 'Question', name: 'Q?', acceptedAnswer: { '@type': 'Answer', text: 'A.' } },
    ])
  })

  it('service names the provider and the area', () => {
    expect(ld.service({ name: 'Install', path: '/install', areaServed: 'Chile' })).toMatchObject({
      url: 'https://acme.test/install',
      provider: { '@type': 'Organization', name: 'Acme', url: 'https://acme.test' },
      areaServed: { '@type': 'Country', name: 'Chile' },
    })
    expect(ld.service({ name: 'Install', path: '/install' })).not.toHaveProperty('areaServed')
  })
})
