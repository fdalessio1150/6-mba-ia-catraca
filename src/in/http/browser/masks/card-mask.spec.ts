import { expect, test } from 'vitest';
import { insertIntoCard, maskCard } from '@/in/http/browser/masks/card-mask.js';

test.each([
  ['4000000000000001', '4000000000000001'],
  ['4000 0000 0000 0001', '4000000000000001'],
  ['4000-0000-0000-0001', '4000000000000001'],
  ['4000.0000.0000.0001', '4000000000000001'],
  ['40000000000000011', '4000000000000001'],
  ['4000 0000 0000 0001 99', '4000000000000001'],
  ['4000a', '4000'],
  ['abc', ''],
  ['', ''],
  ['٤٠٠٠', ''],
])('só os números, até 16, sem agrupar: "%s"', (text, expected) => {
  expect(maskCard(text)).toBe(expected);
});

test('colado no campo vazio, o cartão com espaços fica com os 16 números (A8)', () => {
  expect(insertIntoCard('', 0, 0, '4000 0000 0000 0001')).toEqual({ value: '4000000000000001', caret: 16 });
});

test('o que não é número, digitado, não entra, e o cursor fica onde estava', () => {
  expect(insertIntoCard('4000', 4, 4, ' ')).toEqual({ value: '4000', caret: 4 });
  expect(insertIntoCard('4000', 2, 2, 'a')).toEqual({ value: '4000', caret: 2 });
});

test('no meio do texto, entra na posição do cursor, e o cursor fica depois do que entrou', () => {
  expect(insertIntoCard('40000001', 4, 4, '1234')).toEqual({ value: '400012340001', caret: 8 });
});

test('no lugar da seleção, que sai', () => {
  expect(insertIntoCard('4000999900000001', 4, 8, '0000')).toEqual({ value: '4000000000000001', caret: 8 });
  expect(insertIntoCard('4000999900000001', 0, 16, '5555 6666 7777 8888')).toEqual({
    value: '5555666677778888',
    caret: 16,
  });
});

test('para em 16: o que passa cai do fim, e o cursor não passa do texto', () => {
  expect(insertIntoCard('400000000000000', 15, 15, '12')).toEqual({ value: '4000000000000001', caret: 16 });
  expect(insertIntoCard('4000000000000001', 0, 0, '9')).toEqual({ value: '9400000000000000', caret: 1 });
  expect(insertIntoCard('4000000000000001', 16, 16, '9')).toEqual({ value: '4000000000000001', caret: 16 });
});
