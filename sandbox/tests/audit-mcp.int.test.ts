import { type AuditOptions, auditConfig } from '@be-partner-labs/payload-audit'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { buildConfig, type CollectionConfig } from 'payload'
import { describe, expect, it } from 'vitest'

// The real plugin on whichever Payload is installed: CI runs this on 3 and on 4.
const signedIn: NonNullable<CollectionConfig['access']>['read'] = ({ req }) => Boolean(req.user)
const closed = () => false

const build = (options: Record<string, unknown>) =>
  buildConfig({
    secret: 'sandbox-test-only',
    db: sqliteAdapter({ client: { url: ':memory:' } }),
    collections: [
      { slug: 'admins', auth: true, fields: [] },
      { slug: 'customers', auth: true, fields: [] },
      {
        slug: 'orders',
        access: { read: signedIn, create: closed, update: closed, delete: closed },
        fields: [{ name: 'code', type: 'text' }],
      },
    ],
    admin: { user: 'admins' },
    // Its options differ between 3 and 4.
    plugins: [mcpPlugin(options as never)],
  })

const v4 = (await build({})).collections.some((c) => 'validate' in c.access)
const audit = async (options: Record<string, unknown>, declared: AuditOptions = {}) =>
  (await auditConfig(build(options), declared))
    .filter((f) => /mcp/.test(f.code) || /(^|:)mcp(\W|$)/.test(f.target))
    .map((f) => `${f.code} ${f.target}`)
const customer = { user: { id: 'audit', collection: 'customers' } }
const handler = () => ({ content: [{ type: 'text', text: 'ok' }] })

describe.runIf(v4)('payload-audit with plugin-mcp on Payload 4', () => {
  it('sees that a customer can use MCP by default', async () => {
    expect(await audit({})).toEqual([])
    expect(await audit({}, { personas: { customer } })).toEqual(['mcp-access customer:mcp'])
  })

  it('accepts a plugin limited to people with admin access', async () => {
    const access = ({ permissions }: { permissions?: { canAccessAdmin?: boolean } }) =>
      Boolean(permissions?.canAccessAdmin)
    expect(await audit({ access }, { personas: { customer } })).toEqual([])
  })

  it('lists custom tools, and no built-in one', async () => {
    const tool = { description: 'Refund', handler }
    const options = { tools: { refund: tool }, collections: { orders: { tools: { ship: tool } } } }
    expect(await audit(options)).toEqual([
      'mcp-tool-unreviewed mcp:tool orders.ship',
      'mcp-tool-unreviewed mcp:tool refund',
    ])
  })
})

describe.runIf(!v4)('payload-audit with plugin-mcp on Payload 3', () => {
  it('reads what API keys may be granted', async () => {
    const options = {
      collections: { orders: { enabled: { find: true } } },
      mcp: { tools: [{ name: 'refund', description: 'Refund', parameters: {}, handler }] },
    }
    expect(await audit(options)).toEqual([
      'mcp-exposure mcp:orders.find',
      'mcp-tool-unreviewed mcp:tool refund',
    ])
    expect(
      await audit(options, { mcp: { expose: { orders: ['find'] }, tools: ['refund'] } }),
    ).toEqual([])
  })
})
