import {
  createSubmitHandler,
  createSubmitRoute,
  getPublicForm,
  normalizeSubmission,
  validateSubmission,
} from '@be-partner-labs/payload-forms'
import config from '@payload-config'
import { getPayload, type Payload, type PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { setRateLimited, submitted } from '../src/forms'

let payload: Payload
let formId: number | string

const submit = async (body: unknown, headers: Record<string, string> = {}) => {
  const endpoint = payload.collections['form-submissions'].config.endpoints
    ? (
        payload.collections['form-submissions'].config.endpoints as {
          path: string
          handler: (req: PayloadRequest) => Promise<Response>
        }[]
      ).find((e) => e.path === '/submit')
    : undefined
  if (!endpoint) throw new Error('no /submit endpoint')
  const req = {
    payload,
    user: null,
    url: 'https://www.example.com/api/form-submissions/submit',
    headers: new Headers(headers),
    json: async () => body,
  } as unknown as PayloadRequest
  const res = await endpoint.handler(req)
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

const human = { renderedAt: Date.now() - 10_000 }
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

beforeAll(async () => {
  payload = await getPayload({ config })
  const form = await payload.create({
    overrideAccess: true,
    collection: 'forms',
    data: {
      title: 'Contact',
      confirmationType: 'redirect',
      redirect: { url: '/thanks' },
      requiresConsent: true,
      emails: [{ emailTo: 'sales@example.com', subject: 'New lead' }],
      fields: [
        { blockType: 'text', name: 'name', label: 'Name', required: true },
        { blockType: 'email', name: 'email', label: 'Email', required: true },
        { blockType: 'text', name: 'phone', label: 'Phone', valueType: 'phone' },
        { blockType: 'textarea', name: 'message', label: 'Message' },
        { blockType: 'message' },
      ],
    },
  })
  formId = form.id
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-forms against a real Form Builder', () => {
  it('validates against the field blocks the plugin stores', async () => {
    const form = await payload.findByID({ overrideAccess: true, collection: 'forms', id: formId })
    expect(validateSubmission(form.fields ?? [], [{ field: 'role', value: 'admin' }])).toEqual([
      { field: 'role', code: 'unknownField' },
      { field: 'name', code: 'required' },
      { field: 'email', code: 'required' },
    ])
    expect(
      normalizeSubmission(form.fields ?? [], [{ field: 'phone', value: '+56 9 1234 5678' }]),
    ).toEqual([{ field: 'phone', value: '+56912345678' }])
  })

  it('stores a valid submission with its consent and origin, and answers only the id', async () => {
    const res = await submit(
      {
        form: formId,
        ...human,
        submissionData: [
          { field: 'name', value: ' Ana ' },
          { field: 'email', value: 'ana@example.cl' },
          { field: 'phone', value: '+56 9 1234 5678' },
          { field: 'consent', value: true },
        ],
      },
      { referer: 'https://www.example.com/contact?x=1', cookie: 'utm_source=newsletter' },
    )
    expect(res.status).toBe(201)
    expect(Object.keys(res.body).sort()).toEqual(['id', 'ok'])

    const stored = await payload.findByID({
      overrideAccess: true,
      collection: 'form-submissions',
      id: res.body.id as number,
    })
    expect(stored.submissionData?.map(({ field, value }) => [field, value])).toEqual([
      ['name', 'Ana'],
      ['email', 'ana@example.cl'],
      ['phone', '+56912345678'],
      ['lead-source-page', '/contact'],
      ['lead-utm-source', 'newsletter'],
    ])
    expect(stored.consentGiven).toBe(true)
    expect(stored.consentAt).toBeTruthy()
    // afterSubmit ran after the commit (a CRM sync can't undo the lead), and the
    // one that threw (a CRM down) didn't undo the submission.
    expect(submitted.at(-1)).toEqual({ id: res.body.id, form: formId, openTransaction: false })
  })

  it('as a Next route, with a native checkbox ("on") stored as consent given', async () => {
    const POST = createSubmitRoute({ payload: async () => payload })
    const response = await POST(
      new Request('https://www.example.com/forms/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          form: formId,
          ...human,
          submissionData: [
            { field: 'name', value: 'Ana' },
            { field: 'email', value: 'ana@example.cl' },
            { field: 'consent', value: 'on' },
          ],
        }),
      }),
    )
    expect(response.status).toBe(201)
    const { id } = (await response.json()) as { id: number }
    const stored = await payload.findByID({
      overrideAccess: true,
      collection: 'form-submissions',
      id,
    })
    expect(stored.consentGiven).toBe(true)
    await expect(
      createSubmitRoute({ payload, collection: 'nope' })(
        new Request('https://x.test', { method: 'POST' }),
      ),
    ).rejects.toThrow(/no POST \/submit/)
  })

  it('stores a file through the Form Builder in the private collection, with its real type', async () => {
    const form = await payload.create({
      overrideAccess: true,
      collection: 'forms',
      data: {
        title: 'Quote',
        confirmationType: 'redirect',
        redirect: { url: '/thanks' },
        fields: [
          { blockType: 'email', name: 'email', label: 'Email', required: true },
          {
            blockType: 'upload',
            name: 'photo',
            label: 'Photo',
            required: true,
            uploadCollection: 'form-attachments',
            mimeTypes: [{ mimeType: 'image/*' }],
          },
        ],
      },
    })
    const POST = createSubmitRoute({ payload })
    const send = (withFile: boolean) => {
      const body = new FormData()
      body.append(
        '_payload',
        JSON.stringify({
          form: form.id,
          ...human,
          submissionData: [{ field: 'email', value: 'ana@example.cl' }],
        }),
      )
      // A real 1×1 PNG, named as a JPEG: the type comes from the bytes.
      if (withFile) body.append('photo', new File([Buffer.from(PNG, 'base64')], 'photo.jpg'))
      return POST(new Request('https://www.example.com/forms/submit', { method: 'POST', body }))
    }

    const missing = await send(false)
    expect([missing.status, (await missing.json()).issues]).toEqual([
      400,
      [{ field: 'photo', code: 'required' }],
    ])

    const res = await send(true)
    expect(res.status).toBe(201)
    const { id } = (await res.json()) as { id: number }
    const stored = await payload.findByID({
      overrideAccess: true,
      collection: 'form-submissions',
      id,
      depth: 1,
    })
    const upload = stored.submissionUploads?.[0]
    expect(upload?.field).toBe('photo')
    const attachments = (upload?.value ?? []) as unknown as {
      relationTo: string
      value: { mimeType: string }
    }[]
    const attachment = attachments[0]
    expect(attachment?.relationTo).toBe('form-attachments')
    expect(attachment?.value.mimeType).toBe('image/png')
    expect(stored.submissionData?.map((entry) => entry.field)).not.toContain('photo')
  })

  it('a malformed PDF refused by Payload is a 400 on the field, and an optional empty upload passes', async () => {
    const form = await payload.create({
      overrideAccess: true,
      collection: 'forms',
      data: {
        title: 'Documents',
        confirmationType: 'redirect',
        redirect: { url: '/thanks' },
        fields: [
          { blockType: 'email', name: 'email', label: 'Email', required: true },
          { blockType: 'upload', name: 'cv', label: 'CV', uploadCollection: 'form-attachments' },
        ],
      },
    })
    const POST = createSubmitRoute({ payload })
    const send = (cv?: File, data: { field: string; value: unknown }[] = []) => {
      const body = new FormData()
      body.append(
        '_payload',
        JSON.stringify({
          form: form.id,
          ...human,
          submissionData: [{ field: 'email', value: 'ana@example.cl' }, ...data],
        }),
      )
      if (cv) body.append('cv', cv)
      return POST(new Request('https://www.example.com/forms/submit', { method: 'POST', body }))
    }
    const empty = await send(undefined, [{ field: 'cv', value: null }])
    expect(empty.status).toBe(201)
    const broken = await send(new File([new TextEncoder().encode('%PDF-1.7 not really')], 'cv.pdf'))
    expect([broken.status, await broken.json()]).toEqual([
      400,
      { error: 'invalid', issues: [{ field: 'cv', code: 'fileType' }] },
    ])
  })

  it('refuses invalid data, unknown fields and a missing consent', async () => {
    const res = await submit({
      form: formId,
      ...human,
      submissionData: [
        { field: 'name', value: 'Ana' },
        { field: 'email', value: 'ana@' },
        { field: 'isAdmin', value: 'true' },
        { field: 'consent', value: 'off' },
      ],
    })
    expect(res.status).toBe(400)
    expect(res.body.issues).toEqual([
      { field: 'email', code: 'email' },
      { field: 'isAdmin', code: 'unknownField' },
      { field: 'consent', code: 'required' },
    ])
  })

  it('a bot gets a 201 and nothing is stored', async () => {
    const before = await payload.count({ overrideAccess: true, collection: 'form-submissions' })
    const honeypot = await submit({ form: formId, honeypot: 'http://spam', submissionData: [] })
    const fast = await submit({ form: formId, renderedAt: Date.now(), submissionData: [] })
    expect([honeypot.status, fast.status]).toEqual([201, 201])
    expect(honeypot.body).toEqual({ ok: true })
    expect(await payload.count({ overrideAccess: true, collection: 'form-submissions' })).toEqual(
      before,
    )
  })

  it('rate limit, unknown form and a garbage body', async () => {
    setRateLimited(true)
    expect((await submit({ form: formId, ...human })).status).toBe(429)
    setRateLimited(false)
    expect((await submit({ form: 999_999, ...human, submissionData: [] })).body).toEqual({
      error: 'unknownForm',
    })
    expect((await submit({ form: formId, ...human, submissionData: 'x' })).status).toBe(400)
  })

  it('the REST create stays closed, and forms are closed to the API', async () => {
    await expect(
      payload.create({
        collection: 'form-submissions',
        data: { form: formId as number, submissionData: [] },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
    await expect(
      payload.findByID({ collection: 'forms', id: formId, overrideAccess: false }),
    ).rejects.toThrow()
  })

  it('getPublicForm gives the page what it needs, never the e-mails', async () => {
    const form = await getPublicForm(payload, formId)
    expect(form).toMatchObject({ title: 'Contact', requiresConsent: true })
    expect(form).not.toHaveProperty('emails')
    expect(await getPublicForm(payload, 999_999)).toBeNull()
    // With `consent: false` there is no `requiresConsent` column to select.
    expect(await getPublicForm(payload, formId, { extra: ['notAField'] })).toMatchObject({
      title: 'Contact',
    })
  })

  it('consent: false neither asks for the consent nor stores it', async () => {
    const handler = createSubmitHandler({
      formsSlug: 'forms',
      submissionsSlug: 'form-submissions',
      consent: false,
    })
    const res = await handler({
      payload,
      user: null,
      url: 'https://www.example.com/api/form-submissions/submit',
      headers: new Headers(),
      json: async () => ({
        form: formId,
        ...human,
        submissionData: [
          { field: 'name', value: 'Ana' },
          { field: 'email', value: 'ana@example.cl' },
        ],
      }),
    } as unknown as PayloadRequest)
    expect(res.status).toBe(201)
    const { id } = (await res.json()) as { id: number }
    const stored = await payload.findByID({
      overrideAccess: true,
      collection: 'form-submissions',
      id,
    })
    expect(stored.consentGiven).toBeFalsy()
    expect(stored.consentAt).toBeFalsy()
  })
})
