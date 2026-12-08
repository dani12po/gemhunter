import { FlatCompat } from '@eslint/eslintrc';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });

export default [
  {
    ignores: [
      '.next/**',
      'out/**',
      'node_modules/**',
      'docs/**',
      'GEMHUNTER_PROMPT_PACK/**',
    ],
  },
  ...compat.extends('next/core-web-vitals'),
  ...compat.extends('plugin:@typescript-eslint/recommended'),
  {
    files: ['next-env.d.ts', '.next/types/**/*.ts'],
    rules: { '@typescript-eslint/triple-slash-reference': 'off' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
    },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'jsx-a11y/role-supports-aria-props': 'off', // jsx-ast-utils crashes on BigInt expressions (known upstream bug)
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
      'react-hooks/exhaustive-deps': 'error',
      'no-restricted-syntax': [
        // TODO(phase 06): raise to 'error' once alert() call sites are
        // migrated to the toast system (recorded in PROMPT-02-REPORT).
        'warn',
        {
          selector: "CallExpression[callee.name='alert']",
          message: 'Use the app toast/notification system instead of alert().',
        },
      ],
    },
  },
];
