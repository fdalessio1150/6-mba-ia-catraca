import { expect, test } from 'vitest';
import { isPartnerKey } from '@/in/http/partner-api/api-key.js';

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
