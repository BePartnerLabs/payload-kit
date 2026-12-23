import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'payload-cloudflare-images',
    include: ['src/**/*.test.ts'],
  },
})
