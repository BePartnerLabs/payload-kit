import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-forms',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
