---
"@be-partner-labs/payload-forms": minor
---

Attachments: the submit endpoint takes multipart (`_payload` plus one part per file) when `attachments` is on, validates everything before storing anything (count, size, the real type by the bytes, the field's `mimeTypes`), refuses a collection anonymous visitors can read, and hands the files to the Form Builder's own upload hook, which stores them in the site's collection. `useFormSubmission` sends files as multipart with upload progress; it can send again on a network failure (`retries`, off by default: the server may have stored it already, and never with a Turnstile token). New `sniffMimeType` and `matchesMimeType`.
