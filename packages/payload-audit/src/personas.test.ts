import type { SanitizedConfig } from 'payload'
import { describe, expect, it } from 'vitest'
import { auditConfig } from './auditConfig.js'

type Req = { req: { user?: { id?: string; roles?: string[] } | null; query?: { secret?: string } } }

const isAdmin = ({ req }: Req) => Boolean(req.user?.roles?.includes('admin'))
const adminOrSelf = ({ req }: Req) =>
  isAdmin({ req }) ? true : req.user ? { id: { equals: req.user.id } } : false
const isOwner = ({ req }: Req) =>
  isAdmin({ req }) ? true : req.user ? { customer: { equals: req.user.id } } : false
const cartSecret = ({ req }: Req) =>
  isOwner({ req }) || (req.query?.secret ? { secret: { equals: req.query.secret } } : false)

// A store shaped like the ecommerce template: public signup, own orders, guest carts.
const users = (rolesAccess: Record<string, unknown> | undefined) => ({
  slug: 'users',
  auth: {},
  access: { read: adminOrSelf, create: () => true, update: adminOrSelf, delete: isAdmin },
  flattenedFields: [
    { name: 'email', type: 'email' },
    { name: 'roles', type: 'select', access: rolesAccess },
  ],
})
const orders = {
  slug: 'orders',
  access: { read: isOwner, create: isAdmin, update: isAdmin, delete: isAdmin },
  flattenedFields: [{ name: 'total', type: 'number' }],
}
const carts = {
  slug: 'carts',
  access: { read: cartSecret, create: () => true, update: cartSecret, delete: isAdmin },
  flattenedFields: [{ name: 'items', type: 'array', flattenedFields: [] }],
}

const store = (rolesAccess?: Record<string, unknown>) =>
  ({
    collections: [users(rolesAccess), orders, carts],
    globals: [],
    endpoints: [],
    graphQL: { disable: true },
    cors: [],
    csrf: ['https://shop.example'],
  }) as unknown as SanitizedConfig

const lockedRoles = { read: isAdmin, create: isAdmin, update: isAdmin }

const options = {
  public: { users: { create: 'open' }, carts: { create: 'open' } },
  personas: {
    customer: {
      user: { id: 'u1', collection: 'users', roles: ['customer'] },
      allowed: {
        users: { read: 'filtered', update: 'filtered' },
        orders: { read: 'filtered' },
        carts: { read: 'filtered', update: 'filtered' },
      },
    },
    guestCart: {
      user: null,
      query: { secret: 'any' },
      allowed: { carts: { read: 'filtered', update: 'filtered' } },
    },
  },
} as const

const codes = (findings: { code: string; target: string }[]) =>
  findings.map((f) => `${f.code} ${f.target}`)

describe('personas', () => {
  it('finds nothing in a store whose access matches what it declares', async () => {
    expect(await auditConfig(store(lockedRoles), options)).toEqual([])
  })

  it('reports what a persona gets beyond its declaration', async () => {
    const findings = await auditConfig(store(lockedRoles), {
      ...options,
      personas: {
        customer: {
          ...options.personas.customer,
          allowed: { users: { read: 'filtered', update: 'filtered' } },
        },
        guestCart: { ...options.personas.guestCart, allowed: {} },
      },
    })
    expect(codes(findings)).toEqual([
      'persona-access customer:carts.update',
      'persona-access guestCart:carts.update',
      'persona-access customer:orders.read',
      'persona-access customer:carts.read',
      'persona-access guestCart:carts.read',
    ])
  })

  it('inherits public: a persona is not reported for what anyone may do', async () => {
    const findings = await auditConfig(store(lockedRoles), options)
    expect(findings.filter((f) => f.target.endsWith('users.create'))).toEqual([])
  })

  it('reports an anonymous hole once, not again for every persona', async () => {
    const findings = await auditConfig(store(lockedRoles), {
      ...options,
      public: { users: { create: 'open' } },
    })
    expect(codes(findings)).toEqual(['public-access carts.create'])
  })

  it('reports a stale persona declaration once', async () => {
    const findings = await auditConfig(store(lockedRoles), {
      ...options,
      personas: {
        ...options.personas,
        customer: {
          ...options.personas.customer,
          allowed: {
            ...options.personas.customer.allowed,
            orders: { read: 'filtered', delete: 'open' },
          },
        },
      },
    })
    expect(codes(findings)).toEqual(['expectation-stale customer:orders.delete'])
  })

  it('catches roles writable on signup and on self-update', async () => {
    expect(codes(await auditConfig(store(), options))).toEqual([
      'privileged-field-writable users.create.roles',
      'privileged-field-writable customer:users.update.roles',
    ])
    const readOnly = await auditConfig(store({ read: isAdmin }), options)
    expect(readOnly.map((f) => f.message)).toEqual([
      expect.stringContaining('can create'),
      expect.stringContaining('can update'),
    ])
  })

  it('accepts extra privileged fields', async () => {
    const findings = await auditConfig(store(lockedRoles), {
      ...options,
      privilegedFields: ['roles', 'email'],
    })
    expect(codes(findings)).toEqual([
      'privileged-field-writable users.create.email',
      'privileged-field-writable customer:users.update.email',
    ])
  })
})
