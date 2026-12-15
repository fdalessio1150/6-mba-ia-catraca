import { describe, expect, test } from 'vitest';
import { createDraft, publishEvent } from '@/app/events/event.js';
import {
  eventFormView,
  readEditForm,
  readEventForm,
  savedEventFormView,
} from '@/in/http/pages/events/event-form.model.js';

const typed = {
  name: ' Jazz ',
  startsAt: '2099-01-31T21:00',
  venue: 'Bar do Porto',
  capacity: '50',
  price: '10,50',
};
const now = new Date('2099-01-31T20:59:59-03:00');

const messages = {
  name: 'Informe o nome do evento.',
  startsAt: 'Informe a data e a hora de início.',
  venue: 'Informe o local do evento.',
  capacity: 'A lotação precisa ser um número inteiro, de 1 a 1.000.000.',
  price: 'O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50.',
};
const startInPast = 'A data de início precisa estar no futuro.';

function read(body: unknown) {
  const { fields, errors } = readEventForm(body, now);
  return { fields, errors };
}

test('converte o texto dos campos', () => {
  expect(read(typed).fields).toEqual({
    name: 'Jazz',
    startsAt: new Date('2099-02-01T00:00:00Z'),
    venue: 'Bar do Porto',
    capacity: 50,
    priceCents: 1050,
  });
});

test('lotação e preço perdem os espaços das pontas, como o nome e o local', () => {
  expect(read({ ...typed, capacity: ' 1.000 ', price: '\t10,00 ' }).fields).toMatchObject({
    capacity: 1000,
    priceCents: 1000,
  });
  expect(read({ ...typed, capacity: '   ', price: ' ' }).errors).toEqual({
    capacity: messages.capacity,
    price: messages.price,
  });
});

test('a data e a hora são de Brasília, com ou sem segundos', () => {
  expect(read({ ...typed, startsAt: '2099-01-31T21:00:07' }).fields?.startsAt).toEqual(
    new Date('2099-01-31T21:00:07-03:00'),
  );
});

test.each([
  ['1', 1],
  ['1000', 1000],
  ['1.000', 1000],
  ['1.000.000', 1_000_000],
])('lotação, com ou sem ponto de milhar: %s', (capacity, expected) => {
  expect(read({ ...typed, capacity }).fields?.capacity).toBe(expected);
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
  expect(read({ ...typed, price }).fields?.priceCents).toBe(expected);
});

test.each<[string, Partial<typeof typed>]>([
  ['nome vazio', { name: '  ' }],
  ['nome acima do limite', { name: 'x'.repeat(101) }],
  ['local vazio', { venue: '' }],
  ['local acima do limite', { venue: 'x'.repeat(201) }],
  ['data vazia', { startsAt: '' }],
  ['data que não existe', { startsAt: '2099-02-31T21:00' }],
  ['data com fuso', { startsAt: '2099-01-31T21:00Z' }],
  ['data sem hora', { startsAt: '2099-01-31' }],
  ['lotação com vírgula', { capacity: '10,5' }],
  ['lotação em notação científica', { capacity: '1e3' }],
  ['lotação com ponto fora do milhar', { capacity: '10.00' }],
  ['lotação com ponto depois de zero', { capacity: '0.100' }],
  ['lotação zero', { capacity: '0' }],
  ['lotação acima do limite', { capacity: '1.000.001' }],
  ['preço com ponto fora do milhar', { price: '10.50' }],
  ['preço com ponto depois de zero', { price: '0.100' }],
  ['preço com 3 casas', { price: '10,999' }],
  ['preço negativo', { price: '-5' }],
  ['preço vazio', { price: '' }],
  ['preço zero', { price: '0,00' }],
  ['preço acima do limite', { price: '1.000.000,01' }],
])('recusa, com a mensagem do campo: %s', (_case, invalid) => {
  const [field] = Object.keys(invalid) as (keyof typeof messages)[];

  expect(read({ ...typed, ...invalid })).toEqual({ errors: { [field as string]: messages[field ?? 'name'] } });
});

test.each([
  ['igual à hora atual', '2099-01-31T20:59:59'],
  ['no mesmo dia, mais cedo', '2099-01-31T08:00'],
  ['em outro ano', '2020-01-31T21:00'],
])('data de início que não está no futuro: %s', (_case, startsAt) => {
  expect(read({ ...typed, startsAt })).toEqual({ errors: { startsAt: startInPast } });
});

test('todas as mensagens de uma vez, inclusive a da data no passado', () => {
  const invalid = { name: '', startsAt: '2020-01-31T21:00', venue: '', capacity: '0', price: '0' };

  expect(read(invalid)).toEqual({ errors: { ...messages, startsAt: startInPast } });
});

test.each<[string, unknown]>([
  ['sem corpo', undefined],
  ['sem os campos', { other: 'x' }],
  ['com os campos repetidos', Object.fromEntries(Object.entries(typed).map(([field, text]) => [field, [text, text]]))],
])('formulário %s: a mensagem de cada campo, e os campos voltam vazios', (_case, body) => {
  const empty = { name: '', startsAt: '', venue: '', capacity: '', price: '' };

  expect(read(body)).toEqual({ errors: messages });
  expect(eventFormView(body, messages)).toEqual({ typed: empty, errors: messages });
});

test('o formulário volta com o que foi digitado, sem converter', () => {
  const refused = { ...typed, capacity: '10,5', price: 'abc' };

  expect(eventFormView(refused)).toEqual({ typed: refused, errors: {} });
});

test('o formulário de edição abre com os dados salvos, no formato que ele mesmo aceita', () => {
  const saved = {
    name: 'Jazz',
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity: 1000,
    priceCents: 123_450,
  };

  const view = savedEventFormView(saved);

  expect(view).toEqual({
    typed: { name: 'Jazz', startsAt: '2099-01-31T21:00', venue: 'Bar do Porto', capacity: '1.000', price: '1.234,50' },
    errors: {},
  });
  expect(read(view.typed).fields).toEqual(saved);
});

test.each([
  ['com segundos', '2099-01-31T21:00:07'],
  ['com segundos zerados e milésimos', '2099-01-31T21:00:00.5'],
  ['com milésimos', '2099-01-31T21:00:07.250'],
])('a data salva %s volta igual ao formulário', (_case, startsAt) => {
  const { fields } = read({ ...typed, startsAt });
  if (fields === undefined) {
    expect.fail('the form refused the date');
  }

  expect(read(savedEventFormView(fields).typed).fields?.startsAt).toEqual(fields.startsAt);
});

describe('editar', () => {
  const draft = createDraft(
    {
      organizerId: 'usr_1',
      name: 'Jazz',
      startsAt: new Date('2099-02-01T00:00:00Z'),
      venue: 'Bar do Porto',
      capacity: 50,
      priceCents: 10_000,
    },
    now,
  );
  const published = publishEvent(draft, now);
  const locked = { startAndVenue: 'Para mudar a data ou o local, cancele este evento e crie outro.' };

  test('o rascunho lê o formulário como a criação', () => {
    const changed = { ...typed, startsAt: '2099-03-01T19:00', venue: 'Casa Nova' };

    expect(readEditForm(changed, draft, now)).toEqual(readEventForm(changed, now));
    expect(readEditForm({}, draft, now)).toEqual({ errors: messages });
  });

  test.each<[string, Readonly<Record<string, unknown>>]>([
    ['sem data e local', { name: 'Outro', capacity: '80', price: '150' }],
    ['com os salvos', { ...typed, name: 'Outro', capacity: '80', price: '150' }],
    ['com os salvos, escritos de outro jeito', { ...typed, startsAt: '2099-01-31T21:00:00', venue: ' Bar do Porto ', name: 'Outro', capacity: '80', price: '150' }],
  ])('publicado, %s: valem a data e o local salvos', (_case, body) => {
    expect(readEditForm(body, published, now)).toEqual({
      fields: { name: 'Outro', startsAt: draft.startsAt, venue: draft.venue, capacity: 80, priceCents: 15_000 },
    });
  });

  test.each<[string, Readonly<Record<string, unknown>>]>([
    ['outra data', { startsAt: '2099-01-31T21:01' }],
    ['outro local', { venue: 'Casa Nova' }],
    ['data no passado', { startsAt: '2020-01-31T21:00' }],
    ['data mal formada', { startsAt: '31/01/2099' }],
    ['local vazio', { venue: '' }],
    ['data repetida', { startsAt: [typed.startsAt, typed.startsAt] }],
  ])('publicado, %s: só a recusa de data e local, antes das mensagens de campo', (_case, changed) => {
    expect(readEditForm({ ...typed, ...changed }, published, now)).toEqual({ errors: locked });
    expect(readEditForm({ ...changed, name: '', capacity: '0', price: '0' }, published, now)).toEqual({
      errors: locked,
    });
  });

  test('publicado: as mensagens só de nome, lotação e preço', () => {
    expect(readEditForm({ name: '', capacity: '0', price: '0' }, published, now)).toEqual({
      errors: { name: messages.name, capacity: messages.capacity, price: messages.price },
    });
  });
});
