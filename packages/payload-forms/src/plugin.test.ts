import type { Block, Field } from 'payload'
import { describe, expect, it } from 'vitest'
import { adminOnly, secureFormBuilder } from './index.js'

const textBlock: Block = { slug: 'text', fields: [{ name: 'name', type: 'text' }] }
const messageBlock: Block = { slug: 'message', fields: [] }
const defaultFields: Field[] = [
  { name: 'title', type: 'text' },
  { name: 'fields', type: 'blocks', blocks: [textBlock, messageBlock] },
]
const names = (fields: Field[]) => fields.map((f) => ('name' in f ? f.name : undefined))
const blocksOf = (fields: Field[]) =>
  (fields.find((f) => 'name' in f && f.name === 'fields') as { blocks: Block[] }).blocks

describe('secureFormBuilder', () => {
  it('never lets the submissions create be public, even if the site opens it', () => {
    const config = secureFormBuilder({
      formSubmissionOverrides: { access: { create: () => true, read: () => true } },
    })
    const access = config.formSubmissionOverrides?.access ?? {}
    expect((access.create as () => boolean)()).toBe(false)
    expect((access.read as () => boolean)()).toBe(true)
  })

  it('adds the submit endpoint next to the site ones', () => {
    const own = { path: '/mine', method: 'get' as const, handler: () => new Response() }
    const config = secureFormBuilder(
      { formSubmissionOverrides: { endpoints: [own] } },
      { path: '/send' },
    )
    expect(config.formSubmissionOverrides?.endpoints).toMatchObject([
      { path: '/mine' },
      { path: '/send', method: 'post' },
    ])
  })

  it('adminOnly follows the rule of the admin panel, not just a session', async () => {
    const can = (user: unknown, admin?: (a: { req: { user: { role?: string } } }) => boolean) =>
      adminOnly({
        req: {
          user,
          payload: {
            config: { admin: { user: 'users' } },
            collections: {
              users: { config: { access: { admin } } },
              customers: { config: { access: {} } },
            },
          },
        },
      } as unknown as Parameters<typeof adminOnly>[0])
    expect(await can(null)).toBe(false)
    expect(await can({ collection: 'users' })).toBe(true)
    expect(await can({ collection: 'customers' })).toBe(false)
    // Customers in the same collection, told apart by role.
    const byRole = ({ req }: { req: { user: { role?: string } } }) => req.user.role === 'admin'
    expect(await can({ collection: 'users', role: 'customer' }, byRole)).toBe(false)
    expect(await can({ collection: 'users', role: 'admin' }, byRole)).toBe(true)
  })

  it('closes forms and submissions to who is not an admin, unless the site decides', () => {
    const { formOverrides, formSubmissionOverrides } = secureFormBuilder()
    expect(formOverrides?.access).toEqual({
      create: adminOnly,
      read: adminOnly,
      update: adminOnly,
      delete: adminOnly,
    })
    expect(formSubmissionOverrides?.access).toMatchObject({ read: adminOnly, delete: adminOnly })
    const open = secureFormBuilder({ formOverrides: { access: { read: () => true } } })
    const openRead = open.formOverrides?.access?.read as () => boolean
    expect(openRead()).toBe(true)
  })

  it('adds requiresConsent and the field extras, without touching the shared blocks', () => {
    const config = secureFormBuilder({
      formOverrides: {
        fields: ({ defaultFields }) => [...defaultFields, { name: 'own', type: 'text' }],
      },
    })
    const fields = config.formOverrides?.fields?.({ defaultFields }) ?? []
    expect(names(fields)).toEqual(['title', 'fields', 'own', 'requiresConsent'])
    const [text, message] = blocksOf(fields)
    expect(names(text?.fields ?? [])).toEqual(['name', 'valueType', 'placeholder', 'autocomplete'])
    expect(message).toBe(messageBlock)
    expect(names(textBlock.fields)).toEqual(['name'])
    // Evaluated again (dev reload): nothing twice.
    const again = config.formOverrides?.fields?.({ defaultFields: fields }) ?? []
    expect(names(blocksOf(again)[0]?.fields ?? [])).toEqual(names(text?.fields ?? []))
    expect(names(again).filter((n) => n === 'requiresConsent')).toHaveLength(1)
  })

  it('stores consentGiven and consentAt on submissions, read-only', () => {
    const config = secureFormBuilder()
    const fields =
      config.formSubmissionOverrides?.fields?.({
        defaultFields: [{ name: 'form', type: 'text' }],
      }) ?? []
    expect(names(fields)).toEqual(['form', 'consentGiven', 'consentAt'])
  })

  it('consent: false adds none of the consent fields and keeps the rest', () => {
    const config = secureFormBuilder({}, { consent: false })
    const fields = config.formOverrides?.fields?.({ defaultFields }) ?? []
    expect(names(fields)).toEqual(['title', 'fields'])
    expect(names(blocksOf(fields)[0]?.fields ?? [])).toContain('valueType')
    const submission: Field[] = [{ name: 'form', type: 'text' }]
    expect(config.formSubmissionOverrides?.fields?.({ defaultFields: submission })).toEqual(
      submission,
    )
  })

  it('takes the slugs the site set', () => {
    const config = secureFormBuilder({ formSubmissionOverrides: { slug: 'leads' } })
    expect(config.formSubmissionOverrides?.slug).toBe('leads')
  })
})
