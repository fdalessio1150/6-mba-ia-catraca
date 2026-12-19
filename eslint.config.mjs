// Adaptado do eslint.config.mjs da skill clean-arch do curso:
// https://github.com/devfullcycle/mba-ia-videomax-harness-scaffold
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Cuidado: a mesma regra declarada em dois blocos não se soma; no arquivo que casa com os dois, vale
// só a do último. Por isso o que vale para todo src/ fica nestas constantes, e cada bloco por
// caminho que declara a mesma regra as repete.
const importsOfSrc = {
  paths: ['process', 'node:process'].map((name) => ({
    name,
    message: 'Only src/env.ts reads the environment: receive the configuration through the constructor.',
  })),
  patterns: [{ group: ['../*'], message: 'Use absolute imports (@/...) instead of relative ones.' }],
};

function restrictImports(...patterns) {
  return ['error', { ...importsOfSrc, patterns: [...importsOfSrc.patterns, ...patterns] }];
}

export default tseslint.config(
  { ignores: ['.claude/', 'coverage/', 'dist/', 'docs/', 'logs/'] },
  {
    // Nenhum comentário desliga uma regra: verificador que parece errado se discute, não se contorna.
    linterOptions: { noInlineConfig: true },
  },
  js.configs.recommended,
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json', './src/in/http/browser/tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'max-classes-per-file': ['error', 1],
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': true }],
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/env.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Only src/env.ts reads the environment: receive the configuration through the constructor.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: { 'no-restricted-imports': restrictImports() },
  },
  {
    files: ['src/app/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': restrictImports({
        group: ['@/in/*', '@/out/*'],
        message: 'app depends on neither in nor out: declare a port and receive it through the constructor.',
      }),
      'no-restricted-syntax': [
        'error',
        {
          selector: "MethodDefinition[kind='set']",
          message: 'No setters in app: a state change is a pure function named after the transition.',
        },
      ],
    },
  },
  {
    files: ['src/in/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': restrictImports({
        group: ['@/out/*'],
        message: 'in does not know out: receive the use case through the constructor.',
      }),
    },
  },
  {
    files: ['src/in/http/browser/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': restrictImports({
        regex: String.raw`^(?!\./)`,
        message: 'The browser only finds what is in browser/, by a relative address (./...).',
      }),
    },
  },
  {
    files: ['**/errors.ts', '**/*.spec.ts'],
    rules: { 'max-classes-per-file': 'off' },
  },
  {
    // Um falso implementa uma porta assíncrona sem ter o que esperar.
    files: ['tests/**/*.ts', '**/*.spec.ts'],
    rules: { '@typescript-eslint/require-await': 'off' },
  },
  {
    files: ['**/*.spec.{ts,mjs,js}', '**/*.in-memory.{ts,mjs,js}'],
    ignores: ['src/**/*.spec.ts', 'tests/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Program',
          message: 'Tests live next to the tested file in src/ or in tests/; fakes, in tests/_shared/fakes/.',
        },
      ],
    },
  },
);
