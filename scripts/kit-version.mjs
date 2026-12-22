// Prints the version shared by every published package (changesets "fixed" group).
// Fails if they differ, so a release tag can only match one version.
import { readdirSync, readFileSync } from 'node:fs'

const versions = new Set()
for (const dir of readdirSync('packages')) {
  const pkg = JSON.parse(readFileSync(`packages/${dir}/package.json`, 'utf8'))
  if (!pkg.private) versions.add(pkg.version)
}
if (versions.size !== 1) {
  console.error(
    `Published packages must share one version, found: ${[...versions].join(', ') || 'none'}`,
  )
  process.exit(1)
}
console.log([...versions][0])
