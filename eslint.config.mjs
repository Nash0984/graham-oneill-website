import tseslint from 'typescript-eslint';
import security from 'eslint-plugin-security';
import { fixupPluginRules } from '@eslint/compat';

// A deliberately focused, reproducible security baseline, not a substitute
// for the external full SAST/dataflow scans or independent engineering review.
export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', 'generated-artifacts/**', '**/src/tools/rules-engine/qc-platform/**', '**/src/tools/plain-language-public-benefits-glossary/lint_engine.js'],
  },
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx,jsx}'],
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    // The security plugin still calls legacy rule-context methods. Use the
    // official compatibility layer rather than pinning an unsupported ESLint.
    plugins: { security: fixupPluginRules(security) },
    rules: {
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-implied-eval': 'error',
      'no-script-url': 'error',
      'no-proto': 'error',
      'no-with': 'error',
      'security/detect-unsafe-regex': 'error',
      'security/detect-eval-with-expression': 'error',
      'security/detect-new-buffer': 'error',
      'security/detect-buffer-noassert': 'error',
    },
  },
];
