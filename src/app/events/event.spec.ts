import { describe, expect, test } from 'vitest';
import { capacity, createDraft, eventName, priceCents, venue } from '@/app/events/event.js';

describe('nome e local', () => {
  test.each([
    ['nome', eventName, 100],
    ['local', venue, 200],
  ])('%s: perde os espaços das pontas, e vale até o limite', (_field, rule, limit) => {
    expect(rule.parse('  Jazz no Porto ')).toBe('Jazz no Porto');
    expect(rule.safeParse('x'.repeat(limit)).success).toBe(true);
    expect(rule.safeParse('x'.repeat(limit + 1)).success).toBe(false);
  });

  test.each(['', '  ', 'Jazz\nno Porto', 'Jazz\0'])('recusados: %j', (text) => {
    expect(eventName.safeParse(text).success).toBe(false);
    expect(venue.safeParse(text).success).toBe(false);
  });
});

test.each([
  ['lotação', capacity, 1_000_000],
  ['preço em centavos', priceCents, 100_000_000],
])('%s: inteiro de 1 até o limite', (_field, rule, limit) => {
  for (const accepted of [1, limit]) {
    expect(rule.safeParse(accepted).success).toBe(true);
  }
  for (const refused of [0, -1, 1.5, limit + 1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(rule.safeParse(refused).success).toBe(false);
  }
});

test('o evento nasce em rascunho, com id próprio', () => {
  const data = {
    organizerId: 'usr_1',
    name: 'Jazz',
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity: 50,
    priceCents: 1050,
  };

  const event = createDraft(data);

  expect(event).toEqual({ ...data, id: expect.stringMatching(/^evt_[\w-]{16}$/) as string, status: 'draft' });
  expect(createDraft(data).id).not.toBe(event.id);
});
