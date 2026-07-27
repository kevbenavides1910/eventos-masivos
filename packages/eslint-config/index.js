/** Shared ESLint baseline for the monorepo (extend in apps as needed). */
module.exports = {
  root: true,
  ignorePatterns: ['dist', 'node_modules', '.next', 'coverage'],
  overrides: [
    {
      files: ['*.ts', '*.tsx'],
      parser: '@typescript-eslint/parser',
      plugins: ['@typescript-eslint'],
      extends: ['eslint:recommended'],
      rules: {
        'no-unused-vars': 'off',
        '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      },
    },
  ],
};
