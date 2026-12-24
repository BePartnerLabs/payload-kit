---
"@be-partner-labs/payload-forms": minor
---

`consent: false` in `secureFormBuilder` leaves out `requiresConsent`, `consentGiven` and `consentAt`, and the submit endpoint does not handle consent. The default does not change. In a site that already has these columns, turning it off drops them in the migration, with the consent stored so far: back it up first.
