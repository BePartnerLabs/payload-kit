import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-seo',
    include: ['src/**/*.test.ts'],
  },
})
