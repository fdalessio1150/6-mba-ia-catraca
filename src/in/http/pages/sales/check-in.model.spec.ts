import { describe, expect, test } from 'vitest';
import { submittedResult } from '@/in/http/pages/sales/check-in.model.js';

describe('submittedResult: a mensagem exata de R10, o código convertido e o que foi digitado (A3, A4)', () => {
  test.each([
    ['invalid', 'Ingresso inválido para este evento'],
    ['not_confirmed', 'Ingresso não confirmado'],
    ['already_used', 'Ingresso já utilizado'],
  ] as const)('%s: %s', (outcome, message) => {
    expect(submittedResult(outcome, 'K7Q2M9XA')).toEqual({
      message,
      allowed: false,
      code: 'K7Q2M9XA',
      value: 'K7Q2M9XA',
    });
  });

  test('o código mostrado vem em maiúsculas e sem os espaços das pontas; o campo, como foi digitado', () => {
    expect(submittedResult('already_used', '  k7q2m9xa ')).toEqual({
      message: 'Ingresso já utilizado',
      allowed: false,
      code: 'K7Q2M9XA',
      value: '  k7q2m9xa ',
    });
  });

  test('só espaços: sem a linha "Código:"', () => {
    expect(submittedResult('invalid', '   ')).toMatchObject({ code: '', value: '   ' });
  });
});
