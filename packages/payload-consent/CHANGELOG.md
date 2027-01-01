# @be-partner-labs/payload-consent

## 0.18.0

### Minor Changes

- fa0317e: El mínimo de Next sube de 16.4.0 a 16.4.5: las versiones anteriores de la 16.4 tienen fallas de seguridad publicadas. Un sitio con una de esas versiones actualiza Next antes de instalar.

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

- a817bd1: Accepts Payload 4 (`4.0.0-beta.15`) as well as 3. Experimental while Payload 4 is in beta: pin its exact version.

### Patch Changes

- a817bd1: `versions: false` on the log, so Payload 4 does not keep a second copy of each record by default. `overrides` still wins.

## 0.14.0

No changes in this release.

## 0.13.0

### Minor Changes

- 4a91554: By default only who may enter the admin panel can read or delete the consent log, not any logged-in user. The `access` option still wins.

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

- d4d8258: Consent banner: a headless ConsentProvider and useConsent (/react) and a neutral ConsentBanner and ConsentPreferencesButton (/ui) with every text from props, reject as easy as accept, categories off by default and styles through CSS custom properties.
- 57fd0c4: New package: cookie consent with configurable categories and a policy version that asks again when it changes, a proof-of-consent log without personal data written only through a bounded, rate-limitable endpoint, and a server read for gating analytics.
