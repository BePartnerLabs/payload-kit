import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-site-texts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
