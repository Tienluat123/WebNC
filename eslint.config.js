import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/coverage/**', '.claude/**', 'travel-eval/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
  },
  {
    files: [
      'eslint.config.js',
      'vite.config.ts',
      'scripts/**/*.{js,mjs,cjs}',
      'backend/**/*.{js,mjs,cjs,ts}',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['frontend/**/*.{js,ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },
);
