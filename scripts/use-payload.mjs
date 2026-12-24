// Points every workspace package at another Payload version, to test against it:
//   node scripts/use-payload.mjs 4.0.0-beta.15 && pnpm install --no-frozen-lockfile
// Only the exact versions used for tests change, never the peer ranges. CI runs it for
// Payload 4; locally, use a copy of the repo or undo it with git.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const version = process.argv[2]
if (!version) {
  console.error('Usage: node scripts/use-payload.mjs <version>')
  process.exit(1)
}
const dirs = ['sandbox', ...readdirSync('packages').map((dir) => `packages/${dir}`)]
for (const dir of dirs) {
  const path = `${dir}/package.json`
  const pkg = JSON.parse(readFileSync(path, 'utf8'))
  for (const deps of [pkg.dependencies, pkg.devDependencies]) {
    for (const name of Object.keys(deps ?? {})) {
      if (name === 'payload' || name.startsWith('@payloadcms/')) deps[name] = version
    }
  }
  writeFileSync(path, `${JSON.stringify(pkg, null, 2)}\n`)
}
