import { checkTabs } from '@be-partner-labs/payload-site-texts'
import { createSiteTextsLoader } from '@be-partner-labs/payload-site-texts/next'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { messages, siteTexts, siteTextsTabs } from '../src/siteTexts'

// Outside Next there is no data cache: run the cached function as is.
vi.mock('next/cache.js', () => ({
  unstable_cache: (fn: () => unknown) => fn,
  revalidateTag: () => {},
}))

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-site-texts in a real Payload', () => {
  it('has every editable section in a tab', () => {
    expect(checkTabs(siteTexts, siteTextsTabs)).toEqual({
      unlisted: [],
      duplicated: [],
      unknown: [],
      unlabeled: [],
    })
  })

  it('stores only clean overrides', async () => {
    const doc = await payload.updateGlobal({
      overrideAccess: true,
      slug: 'site-texts',
      data: {
        overrides: {
          'nav.home': ' Start ',
          'nav.gone': 'x',
          'error.title': 'x',
          'form.submit': '',
        },
      },
    })
    expect(doc.overrides).toEqual({ 'nav.home': 'Start' })
  })

  it('rejects a text that changes the variables', async () => {
    const error = await payload
      .updateGlobal({
        overrideAccess: true,
        slug: 'site-texts',
        data: { overrides: { 'form.greeting': 'Hello {nombre}' } },
      })
      .catch((e: unknown) => e as { data?: { errors?: { message: string }[] } })
    expect(error).toMatchObject({
      data: {
        errors: [{ message: 'form.greeting: it must keep exactly these variables: {name}.' }],
      },
    })
  })

  it("uses the package's admin editor, with the texts as client props", () => {
    const global = payload.config.globals.find((g) => g.slug === 'site-texts')
    const field = global?.fields[0] as { admin?: { components?: { Field?: unknown } } }
    expect(field.admin?.components?.Field).toMatchObject({
      path: '@be-partner-labs/payload-site-texts/ui#SiteTextsField',
      clientProps: { siteTexts: { tabs: siteTextsTabs, defaultLocale: 'en' } },
    })
  })

  it('is closed to the API without a session', async () => {
    await expect(payload.findGlobal({ slug: 'site-texts', overrideAccess: false })).rejects.toThrow(
      /not allowed/i,
    )
  })

  it('serves the file messages with the changes on top to anonymous renders', async () => {
    const loader = createSiteTextsLoader({ payload: async () => payload, texts: siteTexts })
    const merged = await loader.messages('en', messages.en)
    expect(merged.nav.home).toBe('Start')
    expect(merged.form.submit).toBe('Send')
  })
})
