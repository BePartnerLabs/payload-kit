import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-seasons',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
