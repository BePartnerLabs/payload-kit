import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-audit',
    include: ['src/**/*.test.ts'],
  },
})
