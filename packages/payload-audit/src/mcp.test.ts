import type { SanitizedConfig } from 'payload'
import { describe, expect, it } from 'vitest'
import { auditConfig } from './auditConfig.js'
import { toCamelCase } from './mcp.js'

const own = ({ req }: { req: { user?: { id?: string } | null } }) =>
  req.user ? { user: { equals: req.user.id } } : false
const checkbox = (name: string) => ({ name, type: 'checkbox' })

// The keys collection as plugin-mcp 3.x builds it: one group per exposed slug,
// a checkbox per operation, and a group with one checkbox per custom tool.
const keys = {
  slug: 'payload-mcp-api-keys',
  auth: {},
  access: { read: own, create: own, update: own, delete: own },
  flattenedFields: [
    { name: 'label', type: 'text' },
    { name: 'productCategories', type: 'group', flattenedFields: [checkbox('find')] },
    { name: 'machines', type: 'group', flattenedFields: [checkbox('find'), checkbox('delete')] },
    {
      name: 'payload-mcp-tool',
      type: 'group',
      flattenedFields: [checkbox('machineUpdate'), checkbox('seoGet')],
    },
  ],
}
const entity = (slug: string) => ({ slug, access: {}, flattenedFields: [] })

const config = (collections: unknown[]) =>
  ({
    collections,
    globals: [],
    endpoints: [],
    graphQL: { disable: true },
    cors: [],
    csrf: ['https://example.com'],
  }) as unknown as SanitizedConfig

const codes = (findings: { code: string; target: string }[]) =>
  findings.map((f) => `${f.code} ${f.target}`)

describe('plugin-mcp', () => {
  it('skips the check when the plugin is not installed', async () => {
    expect(await auditConfig(config([entity('machines')]))).toEqual([])
  })

  it('reports undeclared operations and tools', async () => {
    const findings = await auditConfig(
      config([entity('machines'), entity('product-categories'), keys]),
    )
    expect(codes(findings)).toEqual([
      'mcp-exposure mcp:machines.delete',
      'mcp-exposure mcp:product-categories.find',
      'mcp-exposure mcp:machines.find',
      'mcp-tool-unreviewed mcp:tool machineUpdate',
      'mcp-tool-unreviewed mcp:tool seoGet',
    ])
  })

  it('accepts what is declared and reports what is declared but gone', async () => {
    const findings = await auditConfig(
      config([entity('machines'), entity('product-categories'), keys]),
      {
        mcp: {
          expose: {
            machines: ['find', 'delete'],
            'product-categories': ['find', 'update'],
          },
          tools: ['machine_update', 'seo_get', 'insight_get'],
        },
      },
    )
    expect(codes(findings)).toEqual([
      'expectation-stale mcp:product-categories.update',
      'expectation-stale mcp:tool insight_get',
    ])
  })

  it('camel-cases like the plugin', () => {
    expect(toCamelCase('product-categories')).toBe('productCategories')
    expect(toCamelCase('machine_update')).toBe('machineUpdate')
    expect(toCamelCase('Site Texts')).toBe('siteTexts')
  })
})
