import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'
import { createSubmitHandler, createSubmitRoute } from './index.js'

const form = { id: 1, fields: [{ blockType: 'email', name: 'email', required: true }] }

const fakePayload = () => {
  const create = vi.fn(async (_args: Record<string, unknown>) => ({ id: 9 }))
  const handler = createSubmitHandler({ formsSlug: 'forms', submissionsSlug: 'form-submissions' })
  const payload = {
    findByID: vi.fn(async () => form),
    create,
    logger: { warn: vi.fn(), error: vi.fn() },
    collections: {
      'form-submissions': { config: { endpoints: [{ path: '/submit', method: 'post', handler }] } },
    },
  } as unknown as Payload
  return { payload, create, handler }
}

const body = {
  form: 1,
  renderedAt: Date.now() - 10_000,
  submissionData: [{ field: 'email', value: 'ana@example.cl' }],
}

describe('the submission keeps the visitor locale (the Form Builder e-mails are per language)', () => {
  it('on the endpoint, from req.locale', async () => {
    const { payload, create, handler } = fakePayload()
    const res = await handler({
      payload,
      locale: 'es',
      headers: new Headers(),
      url: 'https://www.example.com/api/form-submissions/submit?locale=es',
      json: async () => body,
    } as never)
    expect(res.status).toBe(201)
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'es', overrideAccess: true }),
    )
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('req')
  })

  it('as a Next route, from ?locale=', async () => {
    const { payload, create } = fakePayload()
    const POST = createSubmitRoute({ payload })
    const res = await POST(
      new Request('https://www.example.com/forms/submit?locale=en', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    )
    expect(res.status).toBe(201)
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ locale: 'en' }))
  })

  it('no locale, none passed: Payload uses its default', async () => {
    const { payload, create } = fakePayload()
    await createSubmitRoute({ payload })(
      new Request('https://www.example.com/forms/submit', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    )
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('locale')
  })
})
