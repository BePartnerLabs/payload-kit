import type { SanitizedConfig } from 'payload'
import { describe, expect, it } from 'vitest'
import { auditConfig } from './auditConfig.js'
import type { AuditOptions } from './types.js'

type Args = {
  req: { user?: { roles?: string[] } | null }
  permissions?: { canAccessAdmin?: boolean }
}
const signedIn = ({ req }: Args) => Boolean(req.user)
const admin = ({ req }: Args) => Boolean(req.user?.roles?.includes('admin'))
const closed = { read: admin, create: admin, update: admin, delete: admin, validate: admin }

const find = {
  type: 'collectionTool',
  configKey: 'find',
  collectionSlug: 'orders',
  tool: { access: signedIn },
}
const refund = { type: 'tool', configKey: 'refund_order', tool: { access: signedIn } }

const config = (settings?: Record<string, unknown>, plugin: Record<string, unknown> = {}) =>
  ({
    admin: { user: 'users' },
    collections: [
      { slug: 'users', auth: {}, access: { ...closed, admin }, flattenedFields: [] },
      { slug: 'orders', access: closed, flattenedFields: [] },
    ],
    globals: [],
    endpoints: [],
    plugins: [
      {
        slug: '@payloadcms/plugin-mcp',
        options: {},
        ...(settings ? { sanitizedOptions: { oauth: { type: 'builtin' }, ...settings } } : {}),
        ...plugin,
      },
    ],
    graphQL: { disable: true },
    cors: [],
    csrf: ['https://example.com'],
  }) as unknown as SanitizedConfig

const customer = { user: { id: 'audit', collection: 'users', roles: ['customer'] } }
const audit = async (cfg: SanitizedConfig, options: AuditOptions = {}) =>
  (await auditConfig(cfg, options)).map((f) => `${f.code} ${f.target}`)

describe('plugin-mcp on Payload 4', () => {
  it('reports a customer who can use MCP, and accepts it when declared', async () => {
    const cfg = config({ items: [find] })
    expect(await audit(cfg)).toEqual([])
    expect(await audit(cfg, { personas: { customer } })).toEqual(['mcp-access customer:mcp'])
    expect(await audit(cfg, { personas: { customer: { ...customer, mcp: true } } })).toEqual([])
  })

  it('respects the access of the plugin, with the permissions Payload gives it', async () => {
    const access = ({ permissions }: Args) => Boolean(permissions?.canAccessAdmin)
    const cfg = config({ access, items: [find] })
    expect(await audit(cfg, { personas: { customer } })).toEqual([])
    expect(await audit(cfg, { personas: { customer: { ...customer, mcp: true } } })).toEqual([
      'expectation-stale customer:mcp',
    ])
    const editor = { user: { id: 'audit', collection: 'users', roles: ['admin'] } }
    expect(await audit(cfg, { personas: { editor } })).toContain('mcp-access editor:mcp')
  })

  it('reports custom tools, prompts and resources nobody reviewed, and who reaches them', async () => {
    const items = [
      find,
      { type: 'tool', configKey: 'getConfigInfo', tool: { access: signedIn } },
      refund,
      { type: 'collectionTool', configKey: 'ship', collectionSlug: 'orders', tool: {} },
      { type: 'collectionTool', configKey: 'login', collectionSlug: 'users', tool: {} },
      { type: 'prompt', configKey: 'summary', prompt: { access: admin } },
      { type: 'resource', configKey: 'report', resource: { access: admin } },
    ]
    const personas = { customer: { ...customer, mcp: true } }
    const findings = await auditConfig(config({ items }), { personas })
    expect(findings.map((f) => `${f.code} ${f.target}`)).toEqual([
      'mcp-tool-unreviewed mcp:tool refund_order',
      'mcp-tool-unreviewed mcp:tool orders.ship',
      'mcp-tool-unreviewed mcp:tool users.login',
      'mcp-tool-unreviewed mcp:tool prompt:summary',
      'mcp-tool-unreviewed mcp:tool resource:report',
    ])
    expect(findings[0]?.message).toContain('Can be used by: customer.')
    expect(findings[3]?.message).not.toContain('Can be used by')

    const tools = ['refund_order', 'orders.ship', 'users.login', 'prompt:summary', 'gone']
    expect(await audit(config({ items }), { personas, mcp: { tools } })).toEqual([
      'mcp-tool-unreviewed mcp:tool resource:report',
      'expectation-stale mcp:tool gone',
    ])
  })

  it('lets nobody in without a session while OAuth is on', async () => {
    const items = [{ ...refund, tool: { access: () => true } }]
    const mcp = { tools: ['refund_order'] }
    expect(await audit(config({ items }), { mcp })).toEqual([])
    const open = config({ items, oauth: undefined })
    expect(await audit(open, { mcp })).toEqual(['mcp-access mcp'])
    // The same hole is reported once.
    expect(await audit(open, { mcp, personas: { customer } })).toEqual(['mcp-access mcp'])
    expect(await audit(open, { mcp: { ...mcp, anonymous: true } })).toEqual([])
  })

  it('checks the operations only when they are declared', async () => {
    const items = [find, { ...find, configKey: 'restoreVersion' }, { ...find, configKey: 'delete' }]
    expect(await audit(config({ items }), { mcp: { expose: { orders: ['find'] } } })).toEqual([
      'mcp-exposure mcp:orders.delete',
      'mcp-exposure mcp:orders.update',
    ])
  })

  it('says so when it cannot review', async () => {
    expect(await audit(config())).toEqual(['mcp-unreadable mcp'])
    const cfg = config({ items: [find], overrideGetAuthorizedMCP: () => ({}) })
    expect(await audit(cfg, { personas: { customer } })).toEqual([
      'mcp-unreadable mcp:overrideGetAuthorizedMCP',
    ])
    expect(await audit(cfg, { personas: { customer }, mcp: { customAuth: true } })).toEqual([])
  })

  it('reports an access function that throws, and skips a disabled plugin', async () => {
    const access = () => {
      throw new Error('boom')
    }
    expect(await audit(config({ access, items: [find] }), { personas: { customer } })).toEqual([
      'access-error customer:mcp.access',
    ])
    expect(await audit(config({ disabled: true, items: [find] }))).toEqual([])
    expect(await audit(config(undefined, { options: { disabled: true } }))).toEqual([])
  })
})
