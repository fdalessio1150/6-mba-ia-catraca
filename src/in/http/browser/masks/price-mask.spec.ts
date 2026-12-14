import { expect, test } from 'vitest';
import { caretAfterMask, completePrice, maskPrice } from '@/in/http/browser/masks/price-mask.js';

/** The field after each key, always at the end of the text. */
function type(keys: string, start = ''): string {
  return [...keys].reduce((previous, key) => maskPrice(previous + key, previous, key), start);
}

function erase(previous: string): string {
  return maskPrice(previous.slice(0, -1), previous, '');
}

function paste(text: string, over = ''): string {
  return maskPrice(text, over, text);
}

test.each([
  ['123', '123'],
  ['1234', '1.234'],
  ['1000000', '1.000.000'],
  ['1234,5', '1.234,5'],
  ['1234,56', '1.234,56'],
  ['0,01', '0,01'],
])('põe os pontos de milhar a cada tecla: %s', (keys, expected) => {
  expect(type(keys)).toBe(expected);
});

test('os pontos da própria máscara são refeitos', () => {
  expect(erase('1.234')).toBe('123');
  expect(type('5', '1.234')).toBe('12.345');
  expect(erase('1.234,')).toBe('1.234');
  // One digit typed and one erased in the middle.
  expect(maskPrice('1.9234', '1.234', '9')).toBe('19.234');
  expect(maskPrice('1.24', '1.234', '')).toBe('124');
  // The comma in the middle of the thousands.
  expect(maskPrice('1.2,34', '1.234', ',')).toBe('12,34');
});

test('o ponto de quem digita fica onde está, se não separa milhar', () => {
  expect(type('100.00')).toBe('100.00');
  expect(type('10.50')).toBe('10.50');
  expect(type('1234.56')).toBe('1.234.56');
  expect(erase('100.00')).toBe('100.0');
  expect(type('5', '10.5')).toBe('10.55');
});

test('o ponto de quem digita vale, se separa milhar', () => {
  expect(type('1.234')).toBe('1.234');
  expect(type('1.234,56')).toBe('1.234,56');
});

test('apagado o ponto que não separava milhar, a máscara volta a formatar', () => {
  expect(maskPrice('10050', '100.50', '')).toBe('10.050');
});

test('texto colado segue a mesma regra do digitado', () => {
  expect(paste('1234,5')).toBe('1.234,5');
  expect(paste('1.234,56')).toBe('1.234,56');
  expect(paste('100.00')).toBe('100.00');
  expect(paste('1234.56')).toBe('1234.56');
  // Over the price that the mask had formatted: the dot is still of who pasted it.
  expect(paste('1.23', '1.234')).toBe('1.23');
});

test.each(['abc', 'R$ 10', '-5', '1,2,3', ',5', ''])('não mexe no que não é um preço: "%s"', (text) => {
  expect(paste(text)).toBe(text);
  expect(completePrice(text)).toBe(text);
});

test('zero à esquerda não ganha ponto, que o servidor recusaria', () => {
  expect(type('0100')).toBe('0100');
  // The first digit of "1.000" erased, and another typed in its place.
  expect(maskPrice('.000', '1.000', '')).toBe('000');
  expect(maskPrice('5000', '000', '5')).toBe('5.000');
});

test.each([
  ['100', '100,00'],
  ['1234,5', '1.234,50'],
  ['1.234', '1.234,00'],
  ['1.234,56', '1.234,56'],
  ['10,', '10,00'],
])('ao sair do campo, completa as duas casas: %s', (text, expected) => {
  expect(completePrice(text)).toBe(expected);
});

test.each(['100.00', '10.50', '0.100', '1.234.56', '10,999'])('ao sair do campo, não adivinha: %s', (text) => {
  expect(completePrice(text)).toBe(text);
});

test.each([
  ['no fim', '12.345', 0, 6],
  ['no meio', '12.345', 1, 5],
  ['antes do ponto, para a tecla de apagar seguir adiante', '1.234', 3, 1],
  ['no começo', '1.234', 4, 0],
  ['antes da vírgula', '1.234,50', 3, 5],
])('o cursor fica junto do que foi digitado: %s', (_case, masked, charactersAfter, expected) => {
  expect(caretAfterMask(masked, charactersAfter)).toBe(expected);
});
