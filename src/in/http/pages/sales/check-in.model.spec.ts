import { describe, expect, test } from 'vitest';
import { allowedResult, submittedResult } from '@/in/http/pages/sales/check-in.model.js';

describe('submittedResult: a mensagem exata de R10, o código convertido e o que foi digitado (A3, A4)', () => {
  test.each([
    ['invalid', 'Ingresso inválido para este evento'],
    ['event_cancelled', 'Evento cancelado'],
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

describe('allowedResult: só do ingresso confirmado deste evento que passou pelo check-in (F06, A4; F07, A17)', () => {
  const entered = {
    ticketId: 'tkt_aaaaaaaaaaaaaaaa',
    code: 'K7Q2M9XA',
    eventId: 'evt_bbbbbbbbbbbbbbbb',
    status: 'confirmed',
    checkedIn: true,
  } as const;

  test('confirmado, com check-in: entrada liberada, com o código do ingresso', () => {
    expect(allowedResult(entered, entered.eventId)).toEqual({
      message: 'Entrada liberada',
      allowed: true,
      code: 'K7Q2M9XA',
      value: '',
    });
  });

  test('estornado, com check-in: nada', () => {
    expect(allowedResult({ ...entered, status: 'refunded' }, entered.eventId)).toBeUndefined();
  });

  test('sem check-in, ou de outro evento: nada', () => {
    expect(allowedResult({ ...entered, checkedIn: false }, entered.eventId)).toBeUndefined();
    expect(allowedResult(entered, 'evt_cccccccccccccccc')).toBeUndefined();
  });
});
