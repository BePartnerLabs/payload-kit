---
"@be-partner-labs/payload-forms": patch
---

`useFormSubmission` no longer retries by default (`retries: 0`): a network error can come after the server stored the submission, so a retry could store it twice and run `afterSubmit` twice. When a site turns it on, it never retries with a Turnstile token, which works once. The README also notes that existing forms keep their old `uploadCollection` when the site moves attachments to another collection.
