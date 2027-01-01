# @be-partner-labs/payload-forms

## 0.18.0

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.1

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

### Minor Changes

- 5e46590: `consent: false` in `secureFormBuilder` leaves out `requiresConsent`, `consentGiven` and `consentAt`, and the submit endpoint does not handle consent. The default does not change. In a site that already has these columns, turning it off drops them in the migration, with the consent stored so far: back it up first.
- a817bd1: Accepts Payload 4 (`4.0.0-beta.15`) as well as 3. Experimental while Payload 4 is in beta: pin its exact version.

### Patch Changes

- a817bd1: `versions: false` on the submissions, so Payload 4 does not keep a second copy of each one by default. A Form Builder block given by slug is left as it is.

## 0.14.0

No changes in this release.

## 0.13.0

### Minor Changes

- 4a91554: By default only who may enter the admin panel can read or delete submissions, and read, create, edit or delete forms. Before, any logged-in user could, which in a store includes the customers. What the site sets in `access` still wins. **Check it if someone who can't enter the admin reads them through the API**: set `access` for that case. `adminOnly` is exported, to use on the attachments collection.

## 0.12.2

### Patch Changes

- 51e70f4: An optional upload left empty (`undefined`, `null`, `''`) is dropped instead of refused as `unknownField`; a file Payload refuses (a malformed PDF) is a 400 `fileType` on that field, not a 503; stored files get a random prefix so two phones' `image.jpg` don't collide; `progress` is cleared after a failed upload; `DEFAULT_ATTACHMENT_TYPES` is a plain `string[]`.
- 51e70f4: The package now ships its `src`, so the published sourcemaps resolve.

## 0.12.1

### Patch Changes

- e777d22: `useFormSubmission` no longer retries by default (`retries: 0`): a network error can come after the server stored the submission, so a retry could store it twice and run `afterSubmit` twice. When a site turns it on, it never retries with a Turnstile token, which works once. The README also notes that existing forms keep their old `uploadCollection` when the site moves attachments to another collection.

## 0.12.0

### Minor Changes

- 651ecdd: Attachments: the submit endpoint takes multipart (`_payload` plus one part per file) when `attachments` is on, validates everything before storing anything (count, size, the real type by the bytes, the field's `mimeTypes`), refuses a collection anonymous visitors can read, and hands the files to the Form Builder's own upload hook, which stores them in the site's collection. `useFormSubmission` sends files as multipart with upload progress, and sends again once when the network fails. New `sniffMimeType` and `matchesMimeType`.

### Patch Changes

- d79a963: Fixes: `useFormSubmission` leaves the honeypot and Turnstile's input out of the fields (`new FormData(form)` was refused as `unknownField`); a checkbox sent as `"on"` is checked for validation and storage alike, so consent is no longer stored as not given; `reset()` keeps the render time, so a quick retry isn't dropped as a script. New `createSubmitRoute` runs the registered submit endpoint as a Next route handler, outside `/api`. A test checks that `afterSubmit` runs after the commit. The create keeps the visitor's locale (`useFormSubmission({ locale })` sends `?locale=`), so the Form Builder's e-mails go out in the page language.

## 0.11.0

### Minor Changes

- f1d120b: New package, core: one validation for the browser and the server over Form Builder fields (codes instead of messages, unknown fields refused, blocks without a name skipped), normalizers for phones and websites, anti-bot checks (honeypot, minimum fill time, Cloudflare Turnstile that passes when Cloudflare is down) and the lead's origin (same-site page and campaign cookies).
- 4788e50: Plugin: `secureFormBuilder` returns the options of `formBuilderPlugin` with no public create on submissions (whatever the site passes) and a `POST /submit` endpoint that runs rate limit, honeypot and timing, Turnstile, validation against the form, normalization and the lead's origin, then the create and the site's `afterSubmit` (an error there never undoes the submission). Forms get `requiresConsent` (stored as `consentGiven`/`consentAt`), and per field a value type, a placeholder and the browser autofill; forms are closed to the API unless the site decides, with `getPublicForm` for the page.
- 8796675: `/react` entry: headless `useFormSubmission` sends to the submit endpoint with the honeypot, the render time and the Turnstile token, and gives back status and per-field issues as codes. `useTurnstile` is optional, loads Cloudflare's script once per page and renders the widget only once the form is in use.
