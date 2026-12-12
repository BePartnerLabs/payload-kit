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
      collection: 'pages',
      data: { title: 'About', slug: 'about' },
    })
    await payload.create({
      collection: 'redirects',
      data: {
        from: '/about-us',
        type: '302',
        to: { type: 'reference', reference: { relationTo: 'pages', value: about.id } },
      },
    })
    await payload.create({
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
})
