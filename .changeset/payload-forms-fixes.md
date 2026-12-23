---
"@be-partner-labs/payload-forms": patch
---

Fixes: `useFormSubmission` leaves the honeypot and Turnstile's input out of the fields (`new FormData(form)` was refused as `unknownField`); a checkbox sent as `"on"` is checked for validation and storage alike, so consent is no longer stored as not given; `reset()` keeps the render time, so a quick retry isn't dropped as a script. New `createSubmitRoute` runs the registered submit endpoint as a Next route handler, outside `/api`. A test checks that `afterSubmit` runs after the commit. The create keeps the visitor's locale (`useFormSubmission({ locale })` sends `?locale=`), so the Form Builder's e-mails go out in the page language.
