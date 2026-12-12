import { beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.fn()
vi.mock('next/cache.js', () => ({
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
  unstable_cache: (fn: () => unknown, _keys: string[], opts: { tags: string[] }) => {
    const wrapped = () => fn()
    wrapped.tags = opts.tags
    return wrapped
  },
}))

const { createRedirectsRoute } = await import('./route.js')
const { revalidateRedirects } = await import('./revalidate.js')

const req = { payload: { logger: { info: vi.fn() } } }

beforeEach(() => revalidateTag.mockClear())

describe('createRedirectsRoute', () => {
  it('serves the table as no-store JSON', async () => {
    const GET = createRedirectsRoute(async () => [{ from: '/a', to: '/b', status: 301 }])
    const res = await GET()
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual([{ from: '/a', to: '/b', status: 301 }])
  })
})

describe('revalidateRedirects', () => {
  it('invalidates the tag after a change', () => {
    const doc = { id: 1 }
    const hook = revalidateRedirects('my-tag')
    // biome-ignore lint/suspicious/noExplicitAny: minimal hook args for the test
    expect(hook({ doc, context: {}, req } as any)).toBe(doc)
    expect(revalidateTag).toHaveBeenCalledWith('my-tag', 'max')
  })

  it('is skipped outside a request (migrations, scripts)', () => {
    // biome-ignore lint/suspicious/noExplicitAny: minimal hook args for the test
    revalidateRedirects()({ doc: {}, context: { disableRevalidate: true }, req } as any)
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})
