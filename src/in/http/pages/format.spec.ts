import { expect, test } from 'vitest';
import { formatDateTime, formatMoney, formatWholeNumber } from '@/in/http/pages/format.js';

test.each([
  [1, 'R$ 0,01'],
  [1050, 'R$ 10,50'],
  [123_450, 'R$ 1.234,50'],
  [100_000_000, 'R$ 1.000.000,00'],
])('dinheiro, com espaço comum depois de "R$": %i', (cents, expected) => {
  expect(formatMoney(cents)).toBe(expected);
});

test.each([
  ['2099-01-31T21:00:00-03:00', '31/01/2099 às 21:00'],
  ['2099-02-01T00:05:59-03:00', '01/02/2099 às 00:05'],
  // Still the day before in Brasília.
  ['2099-02-01T02:59:00Z', '31/01/2099 às 23:59'],
  // Between 1985 and 2019 Brasília had a summer time, which the product does not follow.
  ['2018-12-31T23:00:00-03:00', '31/12/2018 às 23:00'],
])('data e hora de Brasília, sempre -03:00: %s', (instant, expected) => {
  expect(formatDateTime(new Date(instant))).toBe(expected);
});

test('inteiro, com ponto de milhar', () => {
  expect([50, 1000, 1_000_000].map(formatWholeNumber)).toEqual(['50', '1.000', '1.000.000']);
});
