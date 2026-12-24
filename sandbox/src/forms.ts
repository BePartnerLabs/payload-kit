import { secureFormBuilder } from '@be-partner-labs/payload-forms'

// What afterSubmit saw, for the integration test.
export const submitted: {
  id: number | string
  form: unknown
  /** True if the create's transaction was still open when afterSubmit ran. */
  openTransaction: boolean
}[] = []
let limited = false
export const setRateLimited = (value: boolean) => {
  limited = value
}

export const forms = secureFormBuilder(
  { fields: { payment: false, upload: true }, uploadCollections: ['form-attachments'] },
  {
    attachments: true,
    rateLimit: () => limited,
    // No Turnstile in the sandbox: no secret, check off.
    turnstileSecret: () => undefined,
    afterSubmit: [
      ({ submission, form, req }) => {
        submitted.push({
          id: submission.id,
          form: form.id,
          // A real id means a transaction still open (a pending Promise is none).
          openTransaction: ['string', 'number'].includes(typeof req.transactionID),
        })
      },
      () => {
        throw new Error('a CRM that is down')
      },
    ],
  },
)
