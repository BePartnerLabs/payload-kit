import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-images',
    include: ['src/**/*.test.ts'],
  },
})
