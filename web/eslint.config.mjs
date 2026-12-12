import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['.next/', '.next-verify*/'] },
  {
    ...tseslint.configs.base,
    files: ['**/*.{ts,tsx,js,mjs}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "ExpressionStatement > CallExpression[callee.object.name='vi'][callee.property.name='hoisted'] > :function[async=true]",
        message: 'vi.hoisted(async ...) returns a promise, and without await the imports below it run before it finishes, so its setup races them (#458). Write await vi.hoisted(async () => { ... }).',
      }],
    },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
    ignores: ['app/layout.tsx'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/lib/utils'],
          importNames: ['CHROME_STORE_URL'],
          message: "A visible link to the store listing needs UTM tags, or the store dashboard can't tell which placement brought the install (#280). Use storeUrl('<placement>') from '@/lib/utils'. The bare URL is only for structured data, in app/layout.tsx and lib/structured-data.ts.",
        }],
      }],
    },
  },
)
