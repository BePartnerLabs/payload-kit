import { normalizeSubmission, validateSubmission } from '@be-partner-labs/payload-forms'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('payload-forms against a real Form Builder form', () => {
  it('reads the field blocks the plugin stores', async () => {
    const form = await payload.create({
      collection: 'forms',
      data: {
        title: 'Contact',
        confirmationType: 'redirect',
        redirect: { url: '/thanks' },
        fields: [
          { blockType: 'text', name: 'name', label: 'Name', required: true },
          { blockType: 'email', name: 'email', label: 'Email', required: true },
          { blockType: 'textarea', name: 'message', label: 'Message' },
          { blockType: 'checkbox', name: 'terms', label: 'Terms', required: true },
          { blockType: 'message' },
        ],
      },
    })
    const fields = form.fields ?? []

    expect(
      validateSubmission(fields, [
        { field: 'name', value: 'Ana' },
        { field: 'email', value: 'ana@example.cl' },
        { field: 'terms', value: true },
      ]),
    ).toEqual([])

    expect(
      validateSubmission(fields, [
        { field: 'email', value: 'ana@' },
        { field: 'role', value: 'admin' },
      ]),
    ).toEqual([
      { field: 'email', code: 'email' },
      { field: 'role', code: 'unknownField' },
      { field: 'name', code: 'required' },
      { field: 'terms', code: 'required' },
    ])

    expect(normalizeSubmission(fields, [{ field: 'name', value: ' Ana ' }])).toEqual([
      { field: 'name', value: 'Ana' },
    ])
  })
})
