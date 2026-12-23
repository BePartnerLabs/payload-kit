# @be-partner-labs/payload-forms

## 0.11.0

### Minor Changes

- f1d120b: New package, core: one validation for the browser and the server over Form Builder fields (codes instead of messages, unknown fields refused, blocks without a name skipped), normalizers for phones and websites, anti-bot checks (honeypot, minimum fill time, Cloudflare Turnstile that passes when Cloudflare is down) and the lead's origin (same-site page and campaign cookies).
- 4788e50: Plugin: `secureFormBuilder` returns the options of `formBuilderPlugin` with no public create on submissions (whatever the site passes) and a `POST /submit` endpoint that runs rate limit, honeypot and timing, Turnstile, validation against the form, normalization and the lead's origin, then the create and the site's `afterSubmit` (an error there never undoes the submission). Forms get `requiresConsent` (stored as `consentGiven`/`consentAt`), and per field a value type, a placeholder and the browser autofill; forms are closed to the API unless the site decides, with `getPublicForm` for the page.
- 8796675: `/react` entry: headless `useFormSubmission` sends to the submit endpoint with the honeypot, the render time and the Turnstile token, and gives back status and per-field issues as codes. `useTurnstile` is optional, loads Cloudflare's script once per page and renders the widget only once the form is in use.
