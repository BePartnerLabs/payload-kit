import type { Config } from 'payload'
import { describe, expect, it } from 'vitest'
import { anonymousReadCap, capReadArgs, isAnonymousRemote } from './anonymousReadCap.js'

describe('capReadArgs', () => {
  it('caps depth and limit', () => {
    expect(capReadArgs({ depth: 10, limit: 500 })).toEqual({ depth: 2, limit: 100 })
  })

  it('treats limit 0 and pagination=false as everything', () => {
    expect(capReadArgs({ limit: 0 }).limit).toBe(100)
    expect(capReadArgs<{ limit?: number; pagination?: boolean }>({ pagination: false }).limit).toBe(
      100,
    )
  })

  it('leaves reasonable reads alone', () => {
    expect(capReadArgs({ depth: 1, limit: 10 })).toEqual({ depth: 1, limit: 10 })
    expect(capReadArgs({})).toEqual({})
  })

  it('honours custom caps', () => {
    expect(capReadArgs({ depth: 5, limit: 50 }, { maxDepth: 3, maxLimit: 20 })).toEqual({
      depth: 3,
      limit: 20,
    })
  })
})

describe('isAnonymousRemote', () => {
  it('is true only without a user and outside the Local API', () => {
    expect(isAnonymousRemote({ payloadAPI: 'REST' })).toBe(true)
    expect(isAnonymousRemote({ payloadAPI: 'GraphQL' })).toBe(true)
    expect(isAnonymousRemote({ payloadAPI: 'local' })).toBe(false)
    expect(isAnonymousRemote({ payloadAPI: 'REST', user: { id: 1 } })).toBe(false)
    expect(isAnonymousRemote(undefined)).toBe(false)
  })
})

describe('anonymousReadCap', () => {
  const config = {
    collections: [
      { slug: 'pages', fields: [] },
      { slug: 'posts', fields: [], hooks: { beforeOperation: [() => undefined] } },
    ],
    globals: [{ slug: 'settings', fields: [] }],
  } as unknown as Config

  const hooksOf = (c: Config) => ({
    pages: c.collections?.[0]?.hooks?.beforeOperation?.length ?? 0,
    posts: c.collections?.[1]?.hooks?.beforeOperation?.length ?? 0,
    settings: c.globals?.[0]?.hooks?.beforeOperation?.length ?? 0,
  })

  it('adds the hook to every collection and global, keeping existing ones', () => {
    expect(hooksOf(anonymousReadCap()(config) as Config)).toEqual({
      pages: 1,
      posts: 2,
      settings: 1,
    })
  })

  it('can be limited to some slugs', () => {
    const out = anonymousReadCap({ collections: ['pages'], globals: [] })(config) as Config
    expect(hooksOf(out)).toEqual({ pages: 1, posts: 1, settings: 0 })
  })

  it('caps only anonymous remote reads', () => {
    const out = anonymousReadCap()(config) as Config
    const hook = out.collections?.[0]?.hooks?.beforeOperation?.[0] as (a: unknown) => unknown
    const args = { depth: 9, limit: 0 }
    expect(hook({ args, operation: 'read', req: { payloadAPI: 'REST' } })).toEqual({
      depth: 2,
      limit: 100,
    })
    expect(hook({ args, operation: 'read', req: { payloadAPI: 'local' } })).toBe(args)
    // Server code with the visitor's req (relations being filled, an endpoint reading a cart)
    for (const overrideAccess of [true, false]) {
      const local = { ...args, overrideAccess }
      expect(hook({ args: local, operation: 'read', req: { payloadAPI: 'REST' } })).toBe(local)
    }
    expect(hook({ args, operation: 'update', req: { payloadAPI: 'REST' } })).toBe(args)
  })
})
