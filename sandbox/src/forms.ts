import { secureFormBuilder } from '@be-partner-labs/payload-forms'

// What afterSubmit saw, for the integration test.
export const submitted: { id: number | string; form: unknown }[] = []
let limited = false
export const setRateLimited = (value: boolean) => {
  limited = value
}

export const forms = secureFormBuilder(
  { fields: { payment: false } },
  {
    rateLimit: () => limited,
    // No Turnstile in the sandbox: no secret, check off.
    turnstileSecret: () => undefined,
    afterSubmit: [
      ({ submission, form }) => {
        submitted.push({ id: submission.id, form: form.id })
      },
      () => {
        throw new Error('a CRM that is down')
      },
    ],
  },
)
