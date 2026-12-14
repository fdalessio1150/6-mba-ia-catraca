import { describe, expect, test } from 'vitest';
import { webUrl } from '../_shared/stack.js';

describe.each(['/', '/health'])('GET %s', (path) => {
  test('responde 200 e devolve o X-Request-Id recebido', async () => {
    const response = await fetch(`${webUrl()}${path}`, { headers: { 'X-Request-Id': 'feature-test-1' } });

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBe('feature-test-1');
  });

  test('sem X-Request-Id no pedido, gera um', async () => {
    const response = await fetch(`${webUrl()}${path}`);

    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
  });
});

test('a saúde diz que o banco responde', async () => {
  const response = await fetch(`${webUrl()}/health`);

  expect(await response.json()).toEqual({ status: 'ok' });
});
