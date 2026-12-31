import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('every variable of Payload 3 has the one of Payload 4 as fallback', () => {
  const css = readFileSync(new URL('./field.css', import.meta.url), 'utf8')
  expect(css.match(/var\(\s*--(theme|style)-/g)?.length).toBeGreaterThan(5)
  expect(css.match(/var\(\s*--(theme|style)-[\w-]+\s*\)/g)).toBeNull()
})
