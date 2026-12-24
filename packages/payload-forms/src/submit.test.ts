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

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const uploadForm = (uploadCollection: string, extra: Record<string, unknown> = {}) => ({
  id: 2,
  fields: [
    { blockType: 'email', name: 'email', required: true },
    { blockType: 'upload', name: 'photo', uploadCollection, ...extra },
  ],
})

const withFiles = (formDoc: unknown, attachments: boolean) => {
  const create = vi.fn(async (_args: Record<string, unknown>) => ({ id: 9 }))
  const handler = createSubmitHandler({
    formsSlug: 'forms',
    submissionsSlug: 'form-submissions',
    attachments,
  })
  const payload = {
    findByID: vi.fn(async () => formDoc),
    create,
    logger: { warn: vi.fn(), error: vi.fn() },
    collections: {
      'form-submissions': { config: { endpoints: [{ path: '/submit', method: 'post', handler }] } },
      'private-files': {
        config: { access: { read: ({ req }: { req: { user: unknown } }) => Boolean(req.user) } },
      },
      'public-files': { config: { access: { read: () => true } } },
    },
  } as unknown as Payload
  return { create, POST: createSubmitRoute({ payload }) }
}

const multipart = (
  files: [string, Uint8Array, string][],
  data = [{ field: 'email', value: 'ana@example.cl' }],
) => {
  const form = new FormData()
  form.append(
    '_payload',
    JSON.stringify({ form: 2, renderedAt: Date.now() - 10_000, submissionData: data }),
  )
  for (const [field, content, name] of files)
    form.append(field, new File([content as BlobPart], name))
  return new Request('https://www.example.com/forms/submit', { method: 'POST', body: form })
}

describe('attachments', () => {
  it('off by default: a request with files is refused, nothing stored', async () => {
    const { create, POST } = withFiles(uploadForm('private-files'), false)
    const res = await POST(multipart([['photo', png, 'a.png']]))
    expect([res.status, await res.json()]).toEqual([400, { error: 'attachmentsDisabled' }])
    expect(create).not.toHaveBeenCalled()
  })

  it('hands the files to the Form Builder with their real type, in a fresh request', async () => {
    const { create, POST } = withFiles(uploadForm('private-files'), true)
    const res = await POST(multipart([['photo', png, 'photo.jpg']]))
    expect(res.status).toBe(201)
    const args = create.mock.calls[0]?.[0] as {
      req: { files: Record<string, { mimetype: string; name: string; size: number }> }
      data: { submissionData: { field: string }[] }
    }
    expect(args.req.files.photo).toMatchObject({ mimetype: 'image/png', size: 12 })
    // A random prefix: phones name every photo the same.
    expect(args.req.files.photo?.name).toMatch(/^[\w-]{8}-photo\.jpg$/)
    expect(args.data.submissionData.map((entry) => entry.field)).not.toContain('photo')
  })

  it('refuses by the bytes, by count and by size, before storing anything', async () => {
    const { create, POST } = withFiles(uploadForm('private-files', { maxFileSize: 10 }), true)
    const fake = new TextEncoder().encode('<html>not a photo</html>')
    let res = await POST(multipart([['photo', fake, 'photo.png']]))
    expect((await res.json()).issues).toEqual([{ field: 'photo', code: 'fileTooLarge' }])
    res = await POST(
      multipart([
        ['photo', png.slice(0, 8), 'a.png'],
        ['photo', png.slice(0, 8), 'b.png'],
      ]),
    )
    expect((await res.json()).issues).toEqual([{ field: 'photo', code: 'tooManyFiles' }])
    res = await POST(multipart([['photo', fake.slice(0, 8), 'photo.png']]))
    expect((await res.json()).issues).toEqual([{ field: 'photo', code: 'fileType' }])
    res = await POST(multipart([['other', png.slice(0, 8), 'a.png']]))
    expect((await res.json()).issues).toEqual([{ field: 'other', code: 'unknownField' }])
    expect(create).not.toHaveBeenCalled()
  })

  it("a field's mimeTypes narrow the accepted types", async () => {
    const { POST } = withFiles(
      uploadForm('private-files', { mimeTypes: [{ mimeType: 'application/pdf' }] }),
      true,
    )
    const res = await POST(multipart([['photo', png, 'a.png']]))
    expect((await res.json()).issues).toEqual([{ field: 'photo', code: 'fileType' }])
  })

  it('an upload field in submissionData (an id of a stored file) is refused', async () => {
    const { POST } = withFiles(uploadForm('private-files'), true)
    const res = await POST(
      multipart(
        [],
        [
          { field: 'email', value: 'ana@example.cl' },
          { field: 'photo', value: '1' },
        ],
      ),
    )
    expect((await res.json()).issues).toEqual([{ field: 'photo', code: 'unknownField' }])
  })

  it('an optional upload left empty (undefined, null, "") is dropped, not refused', async () => {
    const { create, POST } = withFiles(uploadForm('private-files'), true)
    for (const value of [undefined, null, '']) {
      const res = await POST(
        multipart(
          [],
          [
            { field: 'email', value: 'ana@example.cl' },
            { field: 'photo', value: value as never },
          ],
        ),
      )
      expect(res.status).toBe(201)
    }
    const first = create.mock.calls[0]?.[0] as
      | { data: { submissionData: { field: string }[] } }
      | undefined
    const fields = (first?.data.submissionData ?? []).map((entry) => entry.field)
    expect(fields).not.toContain('photo')
  })

  it('a file the Form Builder refuses (an invalid PDF) is a 400 on that field, not a storage failure', async () => {
    const { create, POST } = withFiles(uploadForm('private-files'), true)
    create.mockRejectedValueOnce(
      Object.assign(new Error('The following field is invalid: photo'), {
        name: 'ValidationError',
        data: { errors: [{ path: 'photo', message: 'photo: Failed to upload file' }] },
      }),
    )
    const res = await POST(multipart([['photo', png, 'a.png']]))
    expect([res.status, await res.json()]).toEqual([
      400,
      { error: 'invalid', issues: [{ field: 'photo', code: 'fileType' }] },
    ])
    create.mockRejectedValueOnce(new Error('bucket down'))
    const down = await POST(multipart([['photo', png, 'a.png']]))
    expect([down.status, await down.json()]).toEqual([503, { error: 'fileNotStored' }])
  })

  it('never stores files where an anonymous visitor can read them', async () => {
    const { create, POST } = withFiles(uploadForm('public-files'), true)
    const res = await POST(multipart([['photo', png, 'a.png']]))
    expect([res.status, await res.json()]).toEqual([500, { error: 'attachmentsNotPrivate' }])
    expect(create).not.toHaveBeenCalled()
  })
})
