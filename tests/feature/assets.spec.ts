import { expect, test } from 'vitest';
import { webUrl } from '../_shared/stack.js';

test('o script da máscara do preço é público, e abre também o que ele importa', async () => {
  const address = new URL('/assets/price-field.js', webUrl());

  const script = await fetch(address);

  expect(script.status).toBe(200);
  expect(script.headers.get('content-type')).toMatch(/^application\/javascript/);
  const imported = [...(await script.text()).matchAll(/from '([^']+)'/g)].map(([, path = '']) => path);
  expect(imported).toEqual(['./masks/price-mask.js']);
  for (const path of imported) {
    const response = await fetch(new URL(path, address));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/^application\/javascript/);
  }
});

test.each([
  '/assets/',
  '/assets/other.js',
  '/assets/price-field.ts',
  '/assets/masks',
  '/assets/..%2fserver.js',
  '/assets/%2e%2e/server.js',
])('%s: 404, na página do produto', async (path) => {
  const response = await fetch(`${webUrl()}${path}`);

  expect(response.status).toBe(404);
  expect(await response.text()).toContain('Página não encontrada.');
});
