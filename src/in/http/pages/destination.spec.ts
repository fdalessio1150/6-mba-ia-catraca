import { describe, expect, test } from 'vitest';
import { nextQuery, readNext } from '@/in/http/pages/destination.js';

describe('readNext', () => {
  test.each([
    ['/my-tickets', '/my-tickets'],
    ['/organizer/events?x=1&y=a%26b', '/organizer/events?x=1&y=a%26b'],
    ['/a/../my-tickets', '/my-tickets'],
    ['/eventos/são joão?q=é', '/eventos/s%C3%A3o%20jo%C3%A3o?q=%C3%A9'],
    ['/a\r\nSet-Cookie: x=1', '/aSet-Cookie:%20x=1'],
    ['/?site=https://example.com', '/?site=https://example.com'],
  ])('endereço do produto vale, já resolvido e codificado: %j', (next, expected) => {
    expect(readNext({ next })).toBe(expected);
  });

  test.each([
    'https://example.com',
    'https://example.com/my-tickets',
    '//example.com',
    '/\\example.com',
    '\\\\example.com',
    '/\t/example.com',
    ' //example.com',
    '/.//example.com',
    '/a/..//example.com',
    '/%2e//example.com',
    'javascript:alert(1)',
    'data:text/html,x',
    'blob:http://catraca.invalid/x',
    'http://',
  ])('endereço que leva para fora, ou que não é endereço, conta como nenhum: %j', (next) => {
    expect(readNext({ next })).toBe('');
  });

  test.each([[undefined], [null], [{}], [{ next: '' }], [{ next: ['/a', '/b'] }]])(
    'ausente, vazio ou repetido: %j',
    (source) => {
      expect(readNext(source)).toBe('');
    },
  );
});

test('nextQuery leva o endereço inteiro num parâmetro só, e nada quando não há endereço', () => {
  expect(nextQuery('/events?x=1&y=2')).toBe('?next=%2Fevents%3Fx%3D1%26y%3D2');
  expect(nextQuery('')).toBe('');
});
