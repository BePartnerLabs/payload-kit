import type { Config } from 'payload'
import { describe, expect, it } from 'vitest'
import { adminOnly } from './adminOnly.js'
import { defineSiteTexts, type SiteTextsPluginOptions, siteTextsPlugin } from './index.js'

const texts = defineSiteTexts({
  messages: { en: { nav: { home: 'Home' } } },
  defaultLocale: 'en',
})
const accessOf = async (options: Partial<SiteTextsPluginOptions> = {}) => {
  const config = await siteTextsPlugin({ texts, ...options })({} as Config)
  return config.globals?.[0]?.access
}

describe('siteTextsPlugin access', () => {
  it('is for admins by default, versions included', async () => {
    const closed = { read: adminOnly, readVersions: adminOnly, update: adminOnly }
    expect(await accessOf()).toEqual(closed)
  })

  it('what the site sets wins, and the rest stays closed', async () => {
    const own = () => true
    const rest = { readVersions: adminOnly, update: adminOnly }
    expect(await accessOf({ access: { read: own } })).toEqual({ read: own, ...rest })
    expect(await accessOf({ overrides: { access: { read: own } } })).toEqual({ read: own, ...rest })
  })
})
