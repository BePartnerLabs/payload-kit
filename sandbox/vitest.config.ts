import { fileURLToPath } from 'node:url'
import { defineProject } from 'vitest/config'

export default defineProject({
  resolve: {
    alias: {
      '@payload-config': fileURLToPath(new URL('./src/payload.config.ts', import.meta.url)),
    },
  },
  test: {
    name: 'sandbox',
    include: ['tests/**/*.int.test.ts'],
    environment: 'node',
    // Fresh in-memory database per run; schema is pushed on init.
    env: { PAYLOAD_SECRET: 'sandbox-test-only', DATABASE_URL: ':memory:' },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    server: { deps: { inline: [/@payloadcms/] } },
  },
})
