---
"@be-partner-labs/payload-forms": minor
---

By default only who may enter the admin panel can read or delete submissions, and read, create, edit or delete forms. Before, any logged-in user could, which in a store includes the customers. What the site sets in `access` still wins. **Check it if someone who can't enter the admin reads them through the API**: set `access` for that case. `adminOnly` is exported, to use on the attachments collection.
