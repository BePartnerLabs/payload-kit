import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineSiteTexts } from '../defineSiteTexts.js'

const revalidateTag = vi.fn()
const cached: { keys: string[]; tags: string[] }[] = []
vi.mock('next/cache.js', () => ({
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
  unstable_cache: (fn: () => unknown, keys: string[], opts: { tags: string[] }) => {
    cached.push({ keys, tags: opts.tags })
    return fn
  },
}))

const { createSiteTextsLoader } = await import('./loader.js')
const { revalidateSiteTexts } = await import('./revalidate.js')

const texts = defineSiteTexts({
  messages: { en: { nav: { home: 'Home' } }, es: { nav: { home: 'Inicio' } } },
})

beforeEach(() => {
  revalidateTag.mockReset()
  cached.length = 0
})

describe('createSiteTextsLoader', () => {
  it('reads the global per locale, cached by slug and locale under the tag', async () => {
    const findGlobal = vi.fn(async () => ({ overrides: { 'nav.home': 'Portada', 'nav.x': 'y' } }))
    const loader = createSiteTextsLoader({
      // biome-ignore lint/suspicious/noExplicitAny: minimal Payload for the test
      payload: async () => ({ findGlobal }) as any,
      texts,
      slug: 'texts',
    })

    expect(await loader.overrides('es')).toEqual({ 'nav.home': 'Portada' })
    expect(cached).toEqual([{ keys: ['texts', 'es'], tags: ['texts'] }])
    expect(findGlobal).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'texts',
        locale: 'es',
        fallbackLocale: false,
        overrideAccess: false,
      }),
    )
    expect(await loader.messages('es', { nav: { home: 'Inicio' } })).toEqual({
      nav: { home: 'Portada' },
    })
  })

  it('reads an unknown locale as the default one', async () => {
    const findGlobal = vi.fn(async () => ({ overrides: {} }))
    // biome-ignore lint/suspicious/noExplicitAny: minimal Payload for the test
    await createSiteTextsLoader({ payload: async () => ({ findGlobal }) as any, texts }).overrides(
      'fr',
    )
    expect(findGlobal).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'en', slug: 'site-texts' }),
    )
  })

  it('never throws: a failed read is the file texts', async () => {
    const onError = vi.fn()
    const loader = createSiteTextsLoader({
      payload: async () => {
        throw new Error('db down')
      },
      texts,
      onError,
    })
    expect(await loader.overrides('en')).toEqual({})
    expect(await loader.messages('en', { nav: { home: 'Home' } })).toEqual({
      nav: { home: 'Home' },
    })
    expect(onError).toHaveBeenCalled()
  })
})

describe('revalidateSiteTexts', () => {
  // biome-ignore lint/suspicious/noExplicitAny: minimal hook args for the test
  const run = (hook: any, context = {}) =>
    hook({ doc: { id: 1 }, context, req: { payload: { logger: { warn } } } })
  const warn = vi.fn()

  it('invalidates the tag right away', () => {
    expect(run(revalidateSiteTexts({ tag: 'texts' }))).toEqual({ id: 1 })
    expect(revalidateTag).toHaveBeenCalledWith('texts', { expire: 0 })
  })

  it('is skipped for scripts and only warns outside a request', () => {
    run(revalidateSiteTexts(), { disableRevalidate: true })
    expect(revalidateTag).not.toHaveBeenCalled()

    revalidateTag.mockImplementation(() => {
      throw new Error('no request')
    })
    expect(run(revalidateSiteTexts())).toEqual({ id: 1 })
    expect(warn).toHaveBeenCalled()
  })
})
