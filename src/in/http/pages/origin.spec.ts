import { expect, test } from 'vitest';
import { isForeignOrigin } from '@/in/http/pages/origin.js';

const host = 'localhost:8081';

test.each([undefined, 'http://localhost:8081', 'https://localhost:8081', 'http://LOCALHOST:8081'])(
  'sem o cabeçalho, ou do próprio host: %s',
  (origin) => {
    expect(isForeignOrigin(origin, host)).toBe(false);
  },
);

test('o host do pedido vale em qualquer caixa', () => {
  expect(isForeignOrigin('http://localhost:8081', 'LocalHost:8081')).toBe(false);
});

test.each([
  'http://evil.example',
  'http://localhost:3000',
  'http://localhost',
  'http://sub.localhost:8081',
  'null',
  'nada',
  '',
  'file:///etc',
])('de outra origem, ou mal formado: %j', (origin) => {
  expect(isForeignOrigin(origin, host)).toBe(true);
});

test('sem host no pedido, nenhuma origem confere', () => {
  expect(isForeignOrigin('file:///etc', '')).toBe(true);
});
