import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

// Vitest 4 removed `environmentMatchGlobs`; per-directory environments are now
// expressed as separate projects. Logic/service tests run under node; component
// tests run under jsdom with the shared DOM/`window.api` bootstrap (tests/setup.ts).
const alias = {
  '@shared':   resolve(__dirname, 'src/shared'),
  '@renderer': resolve(__dirname, 'src/renderer/src'),
}

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'node',
          globals: true,
          environment: 'node',
          include: ['tests/**/*.test.{ts,tsx}'],
          exclude: ['tests/components/**'],
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'dom',
          globals: true,
          environment: 'jsdom',
          setupFiles: ['tests/setup.ts'],
          include: ['tests/components/**/*.test.{ts,tsx}'],
        },
      },
    ],
  },
})
