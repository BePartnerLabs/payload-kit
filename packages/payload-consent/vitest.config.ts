import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-consent',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
