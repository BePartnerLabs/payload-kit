# @be-partner-labs/payload-site-texts

## 0.18.0

### Minor Changes

- fa0317e: El mínimo de Next sube de 16.4.0 a 16.4.5: las versiones anteriores de la 16.4 tienen fallas de seguridad publicadas. Un sitio con una de esas versiones actualiza Next antes de instalar.

## 0.17.1

### Patch Changes

- e8c6cac: En Payload 4, el campo de textos vuelve a mostrar sus bordes y colores (la v4 cambió los nombres de sus variables de tema). En Payload 3 se ve igual.

## 0.17.0

No changes in this release.

## 0.16.1

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

### Minor Changes

- a817bd1: Accepts Payload 4 (`4.0.0-beta.15`) as well as 3. Experimental while Payload 4 is in beta: pin its exact version.

## 0.14.0

No changes in this release.

## 0.13.0

### Minor Changes

- 6a81ef7: By default only who may enter the admin panel can read or edit the site texts and their versions, not any logged-in user. `access` and `overrides.access` still win.

## 0.12.2

### Patch Changes

- 51e70f4: The package now ships its `src`, so the published sourcemaps resolve.

## 0.12.1

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.1

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

### Minor Changes

- 60e9f9d: New package: the site's fixed texts editable from /admin on top of its messages files, validated on save (braces, ICU variables, length), cached per locale with tag revalidation, and a tabs check for the site's CI. The global is closed to the API by default; the loader reads it on the server. The admin field is a tabbed editor (/ui) with the file's text as placeholder, search, "only changed" and inline errors, styled through CSS custom properties.
