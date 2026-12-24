import { getRedirectEntries } from '@be-partner-labs/payload-redirects'
import config from '@payload-config'
import { getPayload, type Payload, type RequiredDataFromCollectionSlug } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { paths } from '../src/paths'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-redirects in a real Payload', () => {
  it('reads only the slug of live pages', async () => {
    const find = vi.spyOn(payload, 'find')
    await getRedirectEntries(payload, {
      normalizePath: paths.normalizePath,
      livePages: { collection: 'pages' },
      onSkip: () => {},
    })
    const pagesCall = find.mock.calls.find(([args]) => args.collection === 'pages')
    expect(pagesCall?.[0].select).toEqual({ slug: true })
    find.mockRestore()
  })

  it('stores from normalized and defaults to 301', async () => {
    const redirect = await payload.create({
      overrideAccess: true,
      collection: 'redirects',
      // `type` is omitted on purpose to check its default; the schema marks it required.
      data: {
        from: 'https://example.com/es/Old-Page/?ref=x',
        to: { type: 'custom', url: '/new' },
      } as RequiredDataFromCollectionSlug<'redirects'>,
    })

    expect(redirect.from).toBe('/old-page')
    expect(redirect.type).toBe('301')
  })

  it('builds the lookup table, resolving references and skipping live pages', async () => {
    const about = await payload.create({
      overrideAccess: true,
      collection: 'pages',
      data: { title: 'About', slug: 'about' },
    })
    await payload.create({
      overrideAccess: true,
      collection: 'redirects',
      data: {
        from: '/about-us',
        type: '302',
        to: { type: 'reference', reference: { relationTo: 'pages', value: about.id } },
      },
    })
    await payload.create({
      overrideAccess: true,
      collection: 'redirects',
      data: { from: '/about', type: '301', to: { type: 'custom', url: '/elsewhere' } },
    })

    const entries = await getRedirectEntries(payload, {
      normalizePath: paths.normalizePath,
      livePages: { collection: 'pages' },
      onSkip: () => {},
    })

    expect(entries).toContainEqual({ from: '/about-us', to: '/about', status: 302 })
    expect(entries.find((entry) => entry.from === '/about')).toBeUndefined()
  })

  it('skips the live pages of several collections, each with its own path', async () => {
    await payload.create({
      overrideAccess: true,
      collection: 'pages',
      data: { title: 'Team', slug: 'team' },
    })
    await payload.create({
      overrideAccess: true,
      collection: 'forms',
      data: { title: 'survey', confirmationType: 'redirect', redirect: { url: '/' } },
    })
    for (const from of ['/team', '/forms/survey', '/survey']) {
      await payload.create({
        overrideAccess: true,
        collection: 'redirects',
        data: { from, type: '301', to: { type: 'custom', url: '/elsewhere' } },
      })
    }

    const entries = await getRedirectEntries(payload, {
      normalizePath: paths.normalizePath,
      livePages: [
        { collection: 'pages' },
        { collection: 'forms', select: { title: true }, pathOf: (doc) => `/forms/${doc.title}` },
      ],
      onSkip: () => {},
    })
    const from = entries.map((entry) => entry.from)

    expect(from).toContain('/survey')
    expect(from).not.toContain('/team')
    expect(from).not.toContain('/forms/survey')
  })
})
