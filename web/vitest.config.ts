import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      { find: '@', replacement: local('.') },
      // The site reads uploads in the browser, and only mammoth's browser build takes an arrayBuffer (#278).
      { find: /^mammoth$/, replacement: local('node_modules/mammoth/mammoth.browser.js') },
    ],
  },
  // tsconfig preserves JSX for Next; tests that render a component need it compiled (#190).
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    deps: {
      // Each icon barrel loads thousands of files; unbundled, a cold import took longer than a page test's 20 s timeout (#491).
      optimizer: { ssr: { enabled: true, include: ['@phosphor-icons/react', '@phosphor-icons/react/dist/ssr'] } },
    },
  },
})
