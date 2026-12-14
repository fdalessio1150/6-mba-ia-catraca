import { describe, expect, test } from 'vitest';
import { webUrl } from '../_shared/stack.js';

const visitorLinks = ['href="/login"', 'href="/signup"'];

async function open(path: string, init?: RequestInit) {
  const response = await fetch(`${webUrl()}${path}`, init);
  return { response, html: await response.text() };
}

test('a vitrine provisória usa o layout, com o cabeçalho de visitante', async () => {
  const { response, html } = await open('/');

  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(html).toContain('<html lang="pt-BR">');
  expect(html).toContain('<title>Catraca</title>');
  for (const link of visitorLinks) {
    expect(html).toContain(link);
  }
});

describe('endereço que não existe', () => {
  test.each<[string, string, RequestInit?]>([
    ['GET', '/nada'],
    ['GET', '/health/nada'],
    ['POST sem corpo', '/nada', { method: 'POST' }],
    // The 404 comes before the body is refused.
    ['POST com JSON inválido', '/nada', { method: 'POST', body: '{', headers: { 'Content-Type': 'application/json' } }],
  ])('%s %s: 404, na página do produto', async (_method, path, init) => {
    const { response, html } = await open(path, init);

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(html).toContain('Página não encontrada.');
    expect(html).toContain('Catraca');
    for (const link of visitorLinks) {
      expect(html).toContain(link);
    }
  });
});

describe('endereço mal formado', () => {
  test.each(['/%zz', '/organizer/%zz'])('%s: 400, com o cabeçalho só com o nome do produto', async (path) => {
    const { response, html } = await open(path, { headers: { 'X-Request-Id': 'malformed-1' } });

    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-request-id')).toBe('malformed-1');
    expect(html).toContain('Página não encontrada.');
    expect(html).toContain('Catraca');
    for (const link of visitorLinks) {
      expect(html).not.toContain(link);
    }
  });
});
