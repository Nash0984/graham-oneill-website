const globals = require('globals');
const gts = require('gts');
const ignores = require('gts/eslint.ignores.js');
const reactHooks = require('eslint-plugin-react-hooks');
const recommendedReactHookRules = reactHooks.configs.recommended.rules;

module.exports = [
  {
    ignores: [...ignores, '**/dist/', '**/.expo/', '**/expo-env.d.ts'],
  },
  ...gts,
  {
    files: [
      'artifacts/api-server/src/**/*.js',
      'artifacts/api-server/src/**/*.mjs',
      'artifacts/api-server/test/**/*.js',
    ],
    languageOptions: {
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      'no-unused-vars': [
        'error',
        {
          ignoreRestSiblings: true,
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: [
      'artifacts/**/*.ts',
      'artifacts/**/*.tsx',
      'lib/**/*.ts',
      'scripts/**/*.ts',
    ],
    languageOptions: {
      parserOptions: {
        project: [
          './artifacts/api-server/tsconfig.json',
          './artifacts/mobile/tsconfig.json',
          './artifacts/partner-change-reporting/tsconfig.json',
          './lib/design-tokens/tsconfig.json',
          './scripts/tsconfig.json',
        ],
      },
    },
  },
  {
    files: ['artifacts/**/*.{js,jsx,ts,tsx}'],
    plugins: {'react-hooks': reactHooks},
    rules: {
      'react-hooks/rules-of-hooks':
        recommendedReactHookRules['react-hooks/rules-of-hooks'],
      'react-hooks/exhaustive-deps': 'error',
    },
  },
];
