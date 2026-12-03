import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

const unawaitedHoist = {
  selector: "ExpressionStatement > CallExpression[callee.object.name='vi'][callee.property.name='hoisted'] > :function[async=true]",
  message: 'vi.hoisted(async ...) returns a promise, and without await the imports below it run before it finishes, so its setup races them (#458). Write await vi.hoisted(async () => { ... }).',
}

const unboundedFetch = {
  selector: "CallExpression[callee.name='fetch']:not(:has(Property[key.name='signal']))",
  message: 'A backend call with no time limit leaves the popup waiting forever if the backend stalls (#181, #463, #470). Pass `signal: AbortSignal.timeout(ms)` sized to the call, or call fetchUntilQuiet (src/lib/fetch-until-quiet.ts) for one that streams, and handle the abort.',
}

export default defineConfig(
  { ignores: ['dist/', 'eval/reports/'] },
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
      'no-restricted-syntax': ['error', unawaitedHoist],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', unboundedFetch] },
  },
  // page.ts also runs in the Deno scrape function, which has no DOM types to replace its any with (#261).
  { files: ['src/content/scrapers/page.ts'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  {
    files: ['src/content/scrapers/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "MemberExpression[optional=false][object.type='MemberExpression'][object.property.name='innerText'][object.object.type='TSAsExpression']",
        message: 'An element cast to HTMLElement can be an SVG, whose innerText is undefined in Chrome, so this throws there (#365). Write (el as HTMLElement).innerText?.trim() ?? \'\' and handle the empty text.',
      }, unawaitedHoist, unboundedFetch],
    },
  },
)
