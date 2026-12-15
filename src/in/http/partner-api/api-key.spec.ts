import { expect, test } from 'vitest';
import { isPartnerApiAddress, isPartnerKey } from '@/in/http/partner-api/api-key.js';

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
  ['/api/partner', true],
  ['/api/partner/', true],
  ['/api/partner/%zz', true],
  ['/api/partner/events?x=%zz', true],
  ['/api/partner?x=1', true],
  ['/api/partnerx', false],
  ['/api/partne', false],
  ['/outra/api/partner/x', false],
  ['/API/partner/x', false],
])('o endereço %s é da API: %s', (url, expected) => {
  expect(isPartnerApiAddress(url)).toBe(expected);
});
