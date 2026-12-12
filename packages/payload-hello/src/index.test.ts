import type { Config } from 'payload'
import { describe, expect, it } from 'vitest'
import { helloPlugin } from './index.js'

const baseConfig = {
  collections: [
    { slug: 'pages', fields: [{ name: 'title', type: 'text' }] },
    { slug: 'media', fields: [] },
  ],
} as unknown as Config

describe('helloPlugin', () => {
  it('adds the hello field only to the selected collections', async () => {
    const config = await helloPlugin({ collections: ['pages'] })(baseConfig)
    const [pages, media] = config.collections ?? []

    expect(pages?.fields.map((f) => ('name' in f ? f.name : null))).toEqual(['title', 'hello'])
    expect(media?.fields).toEqual([])
  })

  it('uses the custom greeting as default value', async () => {
    const config = await helloPlugin({ collections: ['pages'], greeting: 'Hola' })(baseConfig)
    const hello = config.collections?.[0]?.fields.at(-1)

    expect(hello).toMatchObject({ name: 'hello', defaultValue: 'Hola' })
  })

  it('keeps the rest of the config untouched', async () => {
    const config = await helloPlugin({ collections: [] })({ ...baseConfig, serverURL: 'x' })

    expect(config.serverURL).toBe('x')
    expect(config.collections).toEqual(baseConfig.collections)
  })
})
