import { describe, expect, test } from 'vitest';
import { checkInOutcome, ticketCode } from '@/app/sales/check-in.js';
import type { Ticket } from '@/app/sales/ticket.js';

describe('ticketCode: o código exato vale como veio', () => {
  test.each(['K7Q2M9XA', 'ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ', '23456789'])('%s', (code) => {
    expect(ticketCode.parse(code)).toBe(code);
  });
});

describe('ticketCode: minúsculas e espaços nas pontas viram o código exato (M9, A6)', () => {
  test.each([
    ['k7q2m9xa', 'K7Q2M9XA'],
    ['  k7q2m9xa  ', 'K7Q2M9XA'],
    ['K7q2M9xA', 'K7Q2M9XA'],
    [' K7Q2M9XA', 'K7Q2M9XA'],
    ['\tk7q2m9xa\t', 'K7Q2M9XA'],
    [' K7Q2M9XA　', 'K7Q2M9XA'],
    [' k7q2m9xa ', 'K7Q2M9XA'],
  ])('%j vira %s', (typed, code) => {
    expect(ticketCode.parse(typed)).toBe(code);
  });
});

describe('ticketCode: fora do formato é inválido (M8, A7)', () => {
  test.each([
    ['vazio', ''],
    ['só espaços', '   '],
    ['só espaços do Unicode', ' 　'],
    ['espaço no meio', 'ABCD EFGH'],
    ['espaço no meio, em minúsculas', 'abcd efgh'],
    ['tab no meio', 'ABCD\tEFGH'],
    ['tamanho 4', 'ABCD'],
    ['tamanho 7', 'ABCDEFG'],
    ['tamanho 9', 'ABCDEFGHJ'],
    ['com 0', 'ABCDEFG0'],
    ['com O', 'OOOOOOOO'],
    ['com o minúsculo, que vira O', 'abcdefgo'],
    ['com 1', 'ABCDEFG1'],
    ['com I', 'ABCDEFGI'],
    ['com i minúsculo, que vira I', 'abcdefgi'],
    ['com ſ, que não vira S', 'ABCDEFGſ'],
    ['com ı, que não vira I', 'ABCDEFGı'],
    ['com letra acentuada', 'ABCDEFGÉ'],
    ['com algarismo de largura total', 'ABCDEFG２'],
    ['com pontuação', 'ABCD-EFG'],
    ['com caractere nulo', 'ABCD\u0000EFG'],
    ['com caractere nulo na ponta', '\u0000ABCDEFGH'],
    ['com caractere de controle', 'ABCDEFG\u0007'],
    ['com HTML', '<b>ZZZZZZZZ</b>'],
  ])('%s: %j', (_case, typed) => {
    expect(ticketCode.safeParse(typed).success).toBe(false);
  });

  test.each([undefined, null, 12345678, ['ABCDEFGH']])('%j, que não é texto', (typed) => {
    expect(ticketCode.safeParse(typed).success).toBe(false);
  });
});

describe('checkInOutcome: a primeira situação verdadeira de R10, na ordem', () => {
  const confirmed: Ticket = {
    id: 'tkt_aaaaaaaaaaaaaaaa',
    eventId: 'evt_bbbbbbbbbbbbbbbb',
    code: 'K7Q2M9XA',
    status: 'confirmed',
    priceCents: 10000,
    buyer: { email: 'ana@example.com' },
    checkedInAt: null,
  };
  const checkedInAt = new Date('2099-01-31T21:05:00-03:00');
  const published = { status: 'published' } as const;
  const cancelled = { status: 'cancelled' } as const;

  test('sem ingresso no evento (não existe ou é de outro evento): inválido', () => {
    expect(checkInOutcome(undefined, published)).toBe('invalid');
  });

  test('sem ingresso no evento cancelado: continua inválido, que vem antes (F07, M20)', () => {
    expect(checkInOutcome(undefined, cancelled)).toBe('invalid');
  });

  test.each(['pending', 'confirmed', 'declined', 'cancelled', 'refunded'] as const)(
    '%s, com ou sem check-in, no evento cancelado: evento cancelado, antes das outras (F07, M19)',
    (status) => {
      expect(checkInOutcome({ ...confirmed, status }, cancelled)).toBe('event_cancelled');
      expect(checkInOutcome({ ...confirmed, status, checkedInAt }, cancelled)).toBe('event_cancelled');
    },
  );

  test.each(['pending', 'declined'] as const)('%s: não confirmado', (status) => {
    expect(checkInOutcome({ ...confirmed, status }, published)).toBe('not_confirmed');
  });

  test('não confirmado vem antes de já utilizado', () => {
    expect(checkInOutcome({ ...confirmed, status: 'pending', checkedInAt }, published)).toBe('not_confirmed');
  });

  test('confirmado, com check-in: já utilizado', () => {
    expect(checkInOutcome({ ...confirmed, checkedInAt }, published)).toBe('already_used');
  });

  test('confirmado, sem check-in: liberado', () => {
    expect(checkInOutcome(confirmed, published)).toBe('allowed');
  });
});
