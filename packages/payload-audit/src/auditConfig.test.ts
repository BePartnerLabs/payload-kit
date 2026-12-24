import type { SanitizedConfig } from 'payload'
import { describe, expect, it } from 'vitest'
import { auditConfig } from './auditConfig.js'
import { formatFindings } from './format.js'

const closed = ({ req }: { req: { user: unknown } }) => Boolean(req.user)
const open = () => true
const published = () => ({ _status: { equals: 'published' } })

const collection = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug,
  access: { read: closed, create: closed, update: closed, delete: closed },
  flattenedFields: [{ name: 'title', type: 'text' }],
  endpoints: [
    { method: 'get', path: '/' },
    { method: 'get', path: '/:id' },
  ],
  ...extra,
})

const config = (extra: Record<string, unknown> = {}) =>
  ({
    collections: [],
    globals: [],
    endpoints: [{ method: 'get', path: '/access' }],
    graphQL: { disable: true },
    cors: [],
    csrf: ['https://example.com'],
    ...extra,
  }) as unknown as SanitizedConfig

const codes = (findings: { code: string; target: string }[]) =>
  findings.map((f) => `${f.code} ${f.target}`)

describe('auditConfig', () => {
  it('finds nothing in a locked config', async () => {
    expect(await auditConfig(config({ collections: [collection('posts')] }))).toEqual([])
  })

  it('reports undeclared anonymous access and accepts it once declared', async () => {
    const posts = collection('posts', {
      access: { read: published, create: open, update: closed, delete: closed },
    })
    expect(codes(await auditConfig(config({ collections: [posts] })))).toEqual([
      'public-access posts.create',
      'public-access posts.read',
    ])
    const declared = { public: { posts: { read: 'filtered', create: 'open' } } } as const
    expect(await auditConfig(config({ collections: [posts] }), declared)).toEqual([])
  })

  it('tells filtered from open', async () => {
    const posts = collection('posts', { access: { ...collection('posts').access, read: open } })
    const findings = await auditConfig(config({ collections: [posts] }), {
      public: { posts: { read: 'filtered' } },
    })
    expect(codes(findings)).toEqual(['public-access posts.read'])
  })

  it('reports a declaration that is more open than the config', async () => {
    const findings = await auditConfig(config({ collections: [collection('posts')] }), {
      public: { posts: { read: 'open' }, gone: { read: 'open' } },
    })
    expect(codes(findings)).toEqual(['expectation-stale posts.read', 'expectation-stale gone'])
  })

  it('rates an open auth collection as critical', async () => {
    const users = collection('users', {
      auth: {},
      access: { ...collection('users').access, read: open },
      flattenedFields: [
        { name: 'email', type: 'email' },
        { name: 'hash', type: 'text', hidden: true },
      ],
    })
    const findings = await auditConfig(config({ collections: [users] }))
    expect(findings.map((f) => [f.code, f.target, f.severity])).toEqual([
      ['public-access', 'users.read', 'critical'],
      ['sensitive-field-readable', 'users.email', 'critical'],
    ])
  })

  it('finds sensitive fields in nested fields and respects field access', async () => {
    const people = collection('people', {
      access: { ...collection('people').access, read: open },
      flattenedFields: [
        {
          name: 'contact',
          type: 'group',
          flattenedFields: [{ name: 'email', type: 'email' }],
        },
        {
          name: 'layout',
          type: 'blocks',
          blocks: [{ flattenedFields: [{ name: 'apiKey', type: 'text' }] }],
        },
        { name: 'secret', type: 'text', access: { read: closed } },
        {
          name: 'private',
          type: 'group',
          access: { read: closed },
          flattenedFields: [{ name: 'token', type: 'text' }],
        },
        { name: 'ownerEmail', type: 'email' },
      ],
    })
    const findings = await auditConfig(config({ collections: [people] }), {
      public: { people: { read: 'open' } },
      sensitiveFields: ['ownerEmail'],
      allowFields: ['people.contact.email'],
    })
    expect(codes(findings)).toEqual([
      'sensitive-field-readable people.layout.apiKey',
      'sensitive-field-readable people.ownerEmail',
    ])
  })

  it('skips the field check when the collection is closed', async () => {
    const users = collection('users', { flattenedFields: [{ name: 'email', type: 'email' }] })
    expect(await auditConfig(config({ collections: [users] }))).toEqual([])
  })

  it('audits globals on read and update', async () => {
    const settings = { slug: 'settings', access: { read: open, update: open }, flattenedFields: [] }
    const findings = await auditConfig(config({ globals: [settings] }), {
      public: { settings: { read: 'open' } },
    })
    expect(codes(findings)).toEqual(['public-access settings.update'])
  })

  it('reports an access function that throws, and one that needs req.payload', async () => {
    const posts = collection('posts', {
      access: {
        ...collection('posts').access,
        read: () => {
          throw new Error('boom')
        },
        create: async ({ req }: { req: { payload: { find: () => unknown } } }) =>
          Boolean(await req.payload.find()),
      },
    })
    const findings = await auditConfig(config({ collections: [posts] }))
    expect(findings.map((f) => [f.code, f.target])).toEqual([
      ['access-error', 'posts.read'],
      ['access-error', 'posts.create'],
    ])
    expect(findings[1]?.message).toContain('pass { payload }')
  })

  it('treats a missing access function as closed', async () => {
    const posts = collection('posts', { access: {} })
    expect(await auditConfig(config({ collections: [posts] }))).toEqual([])
  })

  it('inventories custom endpoints and their reviews', async () => {
    const forms = collection('forms', {
      endpoints: [
        { method: 'get', path: '/' },
        { method: 'post', path: '/:id/duplicate' },
        { method: 'post', path: '/resync' },
      ],
    })
    const users = collection('users', {
      auth: {},
      endpoints: [
        { method: 'post', path: '/login' },
        { method: 'get', path: '/me' },
      ],
    })
    const settings = {
      slug: 'settings',
      access: {},
      flattenedFields: [],
      endpoints: [
        { method: 'get', path: '/' },
        { method: 'post', path: '/sync' },
      ],
    }
    const cfg = config({
      collections: [forms, users],
      globals: [settings],
      endpoints: [
        { method: 'get', path: '/access' },
        { method: 'post', path: '/webhook' },
      ],
    })
    expect(codes(await auditConfig(cfg))).toEqual([
      'endpoint-unreviewed root:POST /webhook',
      'endpoint-unreviewed forms:POST /resync',
      'endpoint-unreviewed settings:POST /sync',
    ])
    const findings = await auditConfig(cfg, {
      reviewedEndpoints: {
        'root:POST /webhook': 'checks the signature',
        'forms:POST /resync': 'checks req.user',
        'settings:POST /sync': 'checks req.user',
        'forms:GET /old': 'removed',
      },
    })
    expect(codes(findings)).toEqual(['endpoint-review-stale forms:GET /old'])
  })

  it('knows the endpoints Payload 4 adds, and still reports them as custom in 3', async () => {
    const endpoints = [{ method: 'post', path: '/validate' }]
    const site = (access: object) =>
      config({
        collections: [collection('posts', { endpoints, access })],
        globals: [{ slug: 'settings', access: {}, flattenedFields: [], endpoints }],
        endpoints: [{ method: 'post', path: '/upload-instructions' }],
      })
    const { access } = collection('posts')
    expect(await auditConfig(site({ ...access, validate: closed }))).toEqual([])
    expect(codes(await auditConfig(site(access)))).toEqual([
      'endpoint-unreviewed root:POST /upload-instructions',
      'endpoint-unreviewed posts:POST /validate',
      'endpoint-unreviewed settings:POST /validate',
    ])
  })

  it('checks GraphQL, CORS and CSRF', async () => {
    const cfg = config({
      graphQL: { disableIntrospectionInProduction: false, disablePlaygroundInProduction: false },
      cors: { origins: '*', headers: [] },
      csrf: [],
    })
    expect(codes(await auditConfig(cfg))).toEqual([
      'cors-wildcard config.cors',
      'graphql-enabled config.graphQL',
      'graphql-introspection config.graphQL',
      'graphql-playground config.graphQL',
      'csrf-empty config.csrf',
    ])
    const allowed = await auditConfig(config({ graphQL: {}, cors: ['*'], csrf: [] }), {
      allow: { graphQL: true, emptyCsrf: true },
    })
    expect(codes(allowed)).toEqual(['cors-wildcard config.cors'])
  })
})

describe('formatFindings', () => {
  it('prints one line per finding', () => {
    expect(formatFindings([])).toBe('No findings.')
    expect(
      formatFindings([
        { code: 'csrf-empty', severity: 'medium', target: 'config.csrf', message: 'x' },
      ]),
    ).toBe('[medium] csrf-empty config.csrf: x')
  })
})
