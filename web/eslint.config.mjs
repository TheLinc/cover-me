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
    files: ['app/dashboard/experience/**/*.tsx', 'components/site/WorkSearchLog.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "JSXAttribute[name.name='aria-label'] :matches(JSXExpressionContainer > .expression, ConditionalExpression > .consequent, ConditionalExpression > .alternate):matches(TemplateLiteral, Identifier, MemberExpression, CallExpression, BinaryExpression, LogicalExpression)",
        message: "Sentry's click breadcrumbs copy aria-label, so a skill or employer in one ends up in error reports (#680). Use fixed text in aria-label. To name the skill for screen readers, put it in a <span className=\"sr-only\"> or point aria-labelledby at visible text.",
      }],
    },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}', 'lib/**/*.ts'],
    rules: {
      'no-restricted-properties': ['error', ...['toSorted', 'toReversed', 'toSpliced'].map((property) => ({
        property,
        message: 'Safari 15 lacks this method and Next.js adds no polyfill, so the page crashes on older iPhones (#542). Copy first, then change the copy: [...list].sort(), [...list].reverse() or [...list].splice().',
      }))],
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
