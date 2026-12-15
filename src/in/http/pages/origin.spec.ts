import { describe, expect, test } from 'vitest';
import { isForeignOrigin, isForeignSubmission, type SubmissionHeaders } from '@/in/http/pages/origin.js';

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

describe('o envio, pelos três sinais do navegador', () => {
  test.each<[string, SubmissionHeaders]>([
    ['sem nenhum (curl)', {}],
    ['Origin do próprio host', { origin: 'http://localhost:8081' }],
    ['Sec-Fetch-Site same-origin', { secFetchSite: 'same-origin' }],
    ['Sec-Fetch-Site none (endereço digitado)', { secFetchSite: 'none' }],
    ['Referer do próprio host', { referer: 'http://localhost:8081/organizer/events/new' }],
    ['Referer do próprio host, em outra caixa', { referer: 'http://LOCALHOST:8081/x' }],
    ['Referer que não é endereço', { referer: 'nada' }],
    ['Referer vazio', { referer: '' }],
    [
      'os três do próprio host',
      { origin: 'http://localhost:8081', secFetchSite: 'same-origin', referer: 'http://localhost:8081/x' },
    ],
  ])('passa: %s', (_case, headers) => {
    expect(isForeignSubmission(headers, host)).toBe(false);
  });

  test.each<[string, SubmissionHeaders]>([
    ['Origin de outro host', { origin: 'http://evil.example' }],
    ['Sec-Fetch-Site cross-site', { secFetchSite: 'cross-site' }],
    ['Sec-Fetch-Site same-site (outra porta ou subdomínio)', { secFetchSite: 'same-site' }],
    ['Referer de outro site', { referer: 'http://evil.example/x' }],
    ['Referer de outra porta do mesmo host', { referer: 'http://localhost:3000/organizer/events/new' }],
    ['Referer de subdomínio', { referer: 'http://sub.localhost:8081/x' }],
    ['Referer sem host', { referer: 'file:///etc' }],
    ['Origin do próprio host, com Referer de outro', { origin: 'http://localhost:8081', referer: 'http://evil.example/x' }],
    ['Origin do próprio host, com Sec-Fetch-Site cross-site', { origin: 'http://localhost:8081', secFetchSite: 'cross-site' }],
  ])('recusa: %s', (_case, headers) => {
    expect(isForeignSubmission(headers, host)).toBe(true);
  });
});
