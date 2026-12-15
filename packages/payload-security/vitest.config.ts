import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-security',
    include: ['src/**/*.test.ts'],
  },
})
