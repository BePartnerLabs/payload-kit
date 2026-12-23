---
"@be-partner-labs/payload-forms": minor
---

Plugin: `secureFormBuilder` returns the options of `formBuilderPlugin` with no public create on submissions (whatever the site passes) and a `POST /submit` endpoint that runs rate limit, honeypot and timing, Turnstile, validation against the form, normalization and the lead's origin, then the create and the site's `afterSubmit` (an error there never undoes the submission). Forms get `requiresConsent` (stored as `consentGiven`/`consentAt`), and per field a value type, a placeholder and the browser autofill; forms are closed to the API unless the site decides, with `getPublicForm` for the page.
