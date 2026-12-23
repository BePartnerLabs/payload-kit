---
"@be-partner-labs/payload-forms": minor
---

`/react` entry: headless `useFormSubmission` sends to the submit endpoint with the honeypot, the render time and the Turnstile token, and gives back status and per-field issues as codes. `useTurnstile` is optional, loads Cloudflare's script once per page and renders the widget only once the form is in use.
