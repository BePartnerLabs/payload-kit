import type { Config, GlobalConfig, TextField } from 'payload'
import { describe, expect, it } from 'vitest'
import { analyticsPlugin } from './index.js'

const base = (globals: GlobalConfig[] = []) => ({ globals }) as unknown as Config
const settings: GlobalConfig = { slug: 'site-settings', fields: [{ name: 'title', type: 'text' }] }
const names = (g?: GlobalConfig) => g?.fields.map((f) => ('name' in f ? f.name : ''))
const run = async (opts: Parameters<typeof analyticsPlugin>[0], globals?: GlobalConfig[]) =>
  (await analyticsPlugin(opts)(base(globals))).globals ?? []

describe('analyticsPlugin', () => {
  it('creates its own global, closed by default', async () => {
    const [own] = await run({})
    expect(own?.slug).toBe('analytics')
    expect(Object.keys(own?.access ?? {})).toEqual(['read', 'update'])
    const read = () => true
    const [open] = await run({ access: { read } })
    expect(open?.access?.read).toBe(read)
    expect(names(own)).toEqual(['ga4MeasurementId', 'metaPixelId'])
  })

  it('adds the fields to an existing global, in a group, with its hooks', async () => {
    const hook = () => {}
    const [g] = await run({ global: 'site-settings', group: 'analytics', afterChange: [hook] }, [
      settings,
    ])
    expect(names(g)).toEqual(['title', 'analytics'])
    expect(g?.hooks?.afterChange).toEqual([hook])
  })

  it('fails early when the global does not exist', async () => {
    await expect(run({ global: 'nope' })).rejects.toThrow('no global "nope"')
  })

  it('validates each id and accepts an empty field', async () => {
    const [own] = await run({ labels: { ga4Invalid: 'bad ga4' } })
    const [ga4, meta] = (own?.fields ?? []) as TextField[]
    const check = (f: TextField | undefined, v: unknown) =>
      ((f as TextField).validate as (v: unknown) => true | string)(v)
    expect([check(ga4, ''), check(ga4, ' G-ABC1234567 '), check(ga4, 'GTM-ABC123')]).toEqual([
      true,
      true,
      'bad ga4',
    ])
    expect([check(meta, '123456789012345'), check(meta, 'EAAB-token')]).toEqual([
      true,
      'Digits only, no spaces or dashes.',
    ])
  })
})
