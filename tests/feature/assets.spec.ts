import { expect, test } from 'vitest';
import { webUrl } from '../_shared/stack.js';

/** The script is public, and so is what it imports, which must be exactly `imports`. */
async function expectPublicScript(scriptPath: string, imports: string[]): Promise<void> {
  const address = new URL(scriptPath, webUrl());

  const script = await fetch(address);

  expect(script.status).toBe(200);
  expect(script.headers.get('content-type')).toMatch(/^application\/javascript/);
  const imported = [...(await script.text()).matchAll(/from '([^']+)'/g)].map(([, path = '']) => path);
  expect(imported).toEqual(imports);
  for (const path of imported) {
    const response = await fetch(new URL(path, address));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/^application\/javascript/);
  }
}

test('o script da máscara do preço é público, e abre também o que ele importa', async () => {
  await expectPublicScript('/assets/price-field.js', ['./masks/price-mask.js']);
});

test('o script da compra é público, e abre também a máscara do cartão, que ele importa (F05-M5)', async () => {
  await expectPublicScript('/assets/purchase-form.js', ['./masks/card-mask.js']);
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
