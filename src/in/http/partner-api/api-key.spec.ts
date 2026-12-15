import { expect, test } from 'vitest';
import { isApiAddress, isPartnerKey } from '@/in/http/partner-api/api-key.js';

test.each([
  ['a chave', 'segredo', true],
  ['ausente', undefined, false],
  ['vazia', '', false],
  ['outra', 'outro', false],
  ['em outras maiúsculas', 'SEGREDO', false],
  ['com algo a mais', 'segredo-', false],
  ['só o começo', 'segre', false],
])('%s: %s', (_case, sent, expected) => {
  expect(isPartnerKey(sent, 'segredo')).toBe(expected);
});

test.each([
  ['/api', true],
  ['/api/', true],
  ['/api?x=1', true],
  ['/api/outro/a/b', true],
  ['/api/%zz', true],
  ['/api/partner', true],
  ['/api/partner/', true],
  ['/api/partner/%zz', true],
  ['/api/partner/events?x=%zz', true],
  ['/api/partner?x=1', true],
  ['/api/partnerx', true],
  ['/apix', false],
  ['/apix/partner/events', false],
  ['/outra/api/partner/x', false],
  ['/API/partner/x', false],
  ['/API', false],
])('o endereço %s é da API: %s', (url, expected) => {
  expect(isApiAddress(url)).toBe(expected);
});
