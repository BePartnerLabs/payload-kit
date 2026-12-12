import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-hello',
    include: ['src/**/*.test.ts'],
  },
})
