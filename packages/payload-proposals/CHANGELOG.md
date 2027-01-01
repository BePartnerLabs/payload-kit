# @be-partner-labs/payload-proposals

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

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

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

### Minor Changes

- 0fe4192: Admin menu for proposals: `proposalsMenu` (core) and `getProposalsMenu` (`/next`) build the menu's data on the server, only for a verified session; `useProposalsMenu` (`/react`) is its headless state and `ProposalsMenu` (`/ui`) a neutral menu styled with `--proposals-*`.
