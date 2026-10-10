// Shared flat config: typescript-eslint (type-aware for no-floating-promises) + import order
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import importX from 'eslint-plugin-import-x';

/** @param {{ tsconfigRootDir: string, ignores?: string[] }} opts */
export function config({ tsconfigRootDir, ignores = [] }) {
  return tseslint.config(
    { ignores: ['dist/**', '.next/**', 'coverage/**', 'next-env.d.ts', '**/*.js', '**/*.mjs', ...ignores] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
      languageOptions: { parserOptions: { projectService: true, tsconfigRootDir } },
      plugins: { 'import-x': importX },
      rules: {
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
        '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports', disallowTypeAnnotations: false }],
        'import-x/order': [
          'warn',
          {
            groups: ['builtin', 'external', 'internal', 'parent', 'sibling'],
            pathGroups: [{ pattern: '@/**', group: 'internal' }],
            'newlines-between': 'always',
          },
        ],
      },
    },
  );
}
