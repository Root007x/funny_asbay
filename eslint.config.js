import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  // The old prototype's evidence is kept as a record, not as code.
  globalIgnores([
    '*.js',
    '!eslint.config.js',
    'vendor',
    'evidence',
    'dist',
    'docs',
    'playwright-report',
    'test-results',
  ]),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked, reactHooks.configs.flat.recommended],
    languageOptions: { parserOptions: { projectService: true } },
  },
  {
    // The engine must stay usable without React.
    files: ['src/game/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['react', 'react-dom', '**/components/*', '**/hooks/*'] }],
    },
  },
  {
    // Gameplay chance is seeded, so that a run can be replayed.
    files: ['src/game/**/*.ts'],
    rules: {
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Use SeededRandom.' }],
    },
  },
]);
