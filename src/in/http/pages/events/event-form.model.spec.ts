import { expect, test } from 'vitest';
import { readEventForm } from '@/in/http/pages/events/event-form.model.js';

const typed = {
  name: ' Jazz ',
  startsAt: '2099-01-31T21:00',
  venue: 'Bar do Porto',
  capacity: '50',
  price: '10,50',
};

test('converte o texto dos campos', () => {
  expect(readEventForm(typed)).toEqual({
    name: 'Jazz',
    startsAt: new Date('2099-02-01T00:00:00Z'),
    venue: 'Bar do Porto',
    capacity: 50,
    priceCents: 1050,
  });
});

test('a data e a hora são de Brasília, com ou sem segundos', () => {
  expect(readEventForm({ ...typed, startsAt: '2099-01-31T21:00:07' }).startsAt).toEqual(
    new Date('2099-01-31T21:00:07-03:00'),
  );
});

test.each([
  ['1', 1],
  ['1000', 1000],
  ['1.000', 1000],
  ['1.000.000', 1_000_000],
])('lotação, com ou sem ponto de milhar: %s', (capacity, expected) => {
  expect(readEventForm({ ...typed, capacity }).capacity).toBe(expected);
});

test.each([
  ['0,01', 1],
  ['100', 10_000],
  ['1234,5', 123_450],
  ['1.234,56', 123_456],
  ['1.000.000,00', 100_000_000],
  // As decimals of reais, these would lose a cent.
  ['1,15', 115],
  ['4,35', 435],
])('preço em centavos: %s', (price, expected) => {
  expect(readEventForm({ ...typed, price }).priceCents).toBe(expected);
});

test.each<[string, Record<string, string>]>([
  ['data que não existe', { startsAt: '2099-02-31T21:00' }],
  ['data com fuso', { startsAt: '2099-01-31T21:00Z' }],
  ['data sem hora', { startsAt: '2099-01-31' }],
  ['lotação com vírgula', { capacity: '10,5' }],
  ['lotação em notação científica', { capacity: '1e3' }],
  ['lotação com ponto fora do milhar', { capacity: '10.00' }],
  ['lotação com ponto depois de zero', { capacity: '0.100' }],
  ['preço com ponto fora do milhar', { price: '10.50' }],
  ['preço com ponto depois de zero', { price: '0.100' }],
  ['preço com 3 casas', { price: '10,999' }],
  ['preço negativo', { price: '-5' }],
  ['preço vazio', { price: '' }],
])('não converte %s', (_case, invalid) => {
  expect(() => readEventForm({ ...typed, ...invalid })).toThrow();
});
