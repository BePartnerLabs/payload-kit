# Claude Code: payload-kit

Read README.md first. Rules:

- This repo and its npm packages are public. Only generic code lives here: never client content, assets, 3D models, renders, copy or data. Never name a client in code, docs, tests, commits, PR titles or descriptions: say "a client site". If a piece names a client's product, it stays in that client's repo.
- Packages never read `process.env`; config is passed in as plugin options.
- `payload` and `next` are `peerDependencies`, never `dependencies`: `payload` as `^3.94.0 || ^4.0.0-beta.15` (the same code on both, see README "Payload 3 y 4"), `next` as `>=16.4.0 <17` (sites run different minors). Exact versions only in `devDependencies` for tests.
- Extensible by design: logic separate from UI, and the shipped UI is optional and replaceable. See README "Cómo se extiende un paquete". In short:
  - Core entry (`@be-partner-labs/payload-x`): plugin, logic, types. No React, no CSS. Everything a site may need to change is a plugin option (slugs, extra fields, access, hooks), never hardcoded.
  - `/react` entry: headless hooks/providers exposing state and actions.
  - `/ui` entry: default components built only on those hooks.
  - Compliance and data integrity (logging, gating, validation) live in core/hooks, never only in the UI, so a custom UI can't skip them.
  - Default UI is visually neutral: no BPL or client branding, no hardcoded copy (texts via props or `payload-site-texts`), CSS-only styling through custom properties (public `--<pkg>-*`, private `--_*`), no Tailwind or CSS-in-JS.
  - Admin components are overridable by path, like Payload's own.
- Every package has `README.md` (usage) and `REQUIREMENTS.md` (what the host site needs). Update them in the same PR as the change.
- Every package change ships with a changeset (`pnpm changeset`).
- Before handing over: `pnpm lint && pnpm build && pnpm typecheck && pnpm test` green (build first: the sandbox typechecks against the packages' `dist`).
- Every package is registered in `sandbox/src/payload.config.ts` and has at least one integration test in `sandbox/tests/` against a real Payload (SQLite in memory).
- Branch `<type>/<issue>-<slug>`; Claude leaves changes staged and proposes the commit, the person commits (lazygit). PR to main, reviewed. Never merge or enable automerge.
- Conventional commits, lowercase subject.
- The dev machine has 8 GB RAM: run builds/tests sequentially.
