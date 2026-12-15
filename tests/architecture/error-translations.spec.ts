import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { AppError } from '@/app/shared/errors.js';
import { errorStatus } from '@/in/http/pages/error-page.js';
import { apiErrorTable } from '@/in/http/partner-api/api-errors.js';

const app = fileURLToPath(new URL('../../src/app/', import.meta.url));

/** Every error class that a use case can throw. */
async function errorClasses(): Promise<(new () => unknown)[]> {
  const files = readdirSync(app, { recursive: true, encoding: 'utf8' }).filter((path) => basename(path) === 'errors.ts');
  const modules = await Promise.all(
    files.map((file) => import(join(app, file)) as Promise<Record<string, unknown>>),
  );
  return modules
    .flatMap((module) => Object.values(module))
    .filter((value): value is new () => unknown => typeof value === 'function' && value !== AppError);
}

test('todo erro dos errors.ts tem tradução nas páginas, em vez de virar 500', async () => {
  const classes = await errorClasses();

  expect(classes.length).toBeGreaterThan(0);
  const untranslated = classes.filter((ErrorClass) => errorStatus(new ErrorClass()) === 500);
  expect(untranslated.map(({ name }) => name)).toEqual([]);
});

test('todo erro dos errors.ts tem uma linha na tabela da API de parceiros: o código do contrato ou, explícito, internal_error', async () => {
  const classes = await errorClasses();

  const missing = classes.filter((ErrorClass) => !apiErrorTable.has(ErrorClass));
  expect(missing.map(({ name }) => name)).toEqual([]);
});

test('a tabela da API só tem classes que existem nos errors.ts', async () => {
  const classes = new Set<unknown>(await errorClasses());

  const stale = [...apiErrorTable.keys()].filter((ErrorClass) => !classes.has(ErrorClass));
  expect(stale).toEqual([]);
});
