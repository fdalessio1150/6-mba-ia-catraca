import { describe, expect, test } from 'vitest';
import {
  DraftCancellationError,
  EventCancelledError,
  EventStartedError,
  PublishedEventDeletionError,
  StartAndVenueLockedError,
  StartInPastError,
} from '@/app/events/errors.js';
import {
  cancelEvent,
  capacity,
  createDraft,
  closedForEditing,
  deleteDraft,
  editEvent,
  eventId,
  eventName,
  priceCents,
  publishEvent,
  startsInFuture,
  venue,
} from '@/app/events/event.js';

describe('nome e local', () => {
  test.each([
    ['nome', eventName, 100],
    ['local', venue, 200],
  ])('%s: perde os espaços das pontas, e vale até o limite', (_field, rule, limit) => {
    expect(rule.parse('  Jazz no Porto ')).toBe('Jazz no Porto');
    expect(rule.safeParse('x'.repeat(limit)).success).toBe(true);
    expect(rule.safeParse('x'.repeat(limit + 1)).success).toBe(false);
  });

  test.each([
    ['nome', eventName, 100],
    ['local', venue, 200],
  ])('%s: o limite conta caracteres, e não unidades UTF-16 (emojis)', (_field, rule, limit) => {
    expect(rule.safeParse('😀'.repeat(limit)).success).toBe(true);
    expect(rule.safeParse('😀'.repeat(limit + 1)).success).toBe(false);
  });

  test.each(['', '  ', 'Jazz\nno Porto', 'Jazz\0', '\u200b', ' \u200b\u2060 ', '\u0301'])('recusados: %j', (text) => {
    expect(eventName.safeParse(text).success).toBe(false);
    expect(venue.safeParse(text).success).toBe(false);
  });

  test.each(['\u200bJazz', 'Jazz\u2060no Porto', '🎷', '42', '!', '$'])(
    'aceitos com algum caractere visível: %j',
    (text) => {
      expect(eventName.parse(text)).toBe(text);
      expect(venue.parse(text)).toBe(text);
    },
  );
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

const now = new Date('2099-01-31T20:59:59-03:00');
const data = {
  organizerId: 'usr_1',
  name: 'Jazz',
  startsAt: new Date('2099-01-31T21:00:00-03:00'),
  venue: 'Bar do Porto',
  capacity: 50,
  priceCents: 1050,
};

test('o evento nasce em rascunho, com id próprio', () => {
  const event = createDraft(data, now);

  expect(event).toEqual({ ...data, id: expect.stringMatching(/^evt_[\w-]{16}$/) as string, status: 'draft' });
  expect(createDraft(data, now).id).not.toBe(event.id);
  expect(eventId.parse(event.id)).toBe(event.id);
});

test('a data de início é depois da hora atual, sem antecedência mínima', () => {
  const { startsAt } = data;

  expect(startsInFuture(startsAt, new Date(startsAt.getTime() - 1))).toBe(true);
  expect(startsInFuture(startsAt, startsAt)).toBe(false);
  expect(() => createDraft(data, startsAt)).toThrow(StartInPastError);
});

test.each(['', 'evt_', 'evt_naoexiste000000', 'evt_naoexiste00000000', 'evt_naoexiste000000\0', 'evt_naoexiste0000000\n', 'usr_naoexiste0000000'])(
  'id que nenhum evento tem: %j',
  (id) => {
    expect(eventId.safeParse(id).success).toBe(false);
  },
);

describe('editar', () => {
  const event = createDraft(data, now);
  const fields = {
    name: 'Jazz no Cais',
    startsAt: new Date('2099-02-01T20:30:00-03:00'),
    venue: 'Casa Nova',
    capacity: 80,
    priceCents: 15_000,
  };

  test('troca os campos, e o id, o dono e o status continuam', () => {
    expect(editEvent(event, fields, now)).toEqual({ ...event, ...fields });
  });

  test('a data nova também precisa estar no futuro', () => {
    expect(() => editEvent(event, { ...fields, startsAt: now }, now)).toThrow(StartInPastError);
  });

  test('o rascunho cuja data já passou se edita, trocando a data', () => {
    const later = new Date(data.startsAt.getTime() + 1);

    expect(editEvent(event, fields, later)).toEqual({ ...event, ...fields });
  });
});

describe('editar o publicado', () => {
  const event = publishEvent(createDraft(data, now), now);
  const kept = { name: 'Jazz no Cais', startsAt: data.startsAt, venue: data.venue, capacity: 80, priceCents: 15_000 };

  test('troca nome, lotação e preço, e continua publicado', () => {
    expect(editEvent(event, kept, now)).toEqual({ ...event, ...kept });
  });

  test.each([
    ['outra data', { startsAt: new Date(data.startsAt.getTime() + 60_000) }],
    ['outro local', { venue: 'Casa Nova' }],
    ['data no passado', { startsAt: new Date(now.getTime() - 1) }],
  ])('%s: recusa', (_case, changed) => {
    expect(() => editEvent(event, { ...kept, ...changed }, now)).toThrow(StartAndVenueLockedError);
  });

  test('depois do início, nada se edita, e essa recusa vem antes da de data e local', () => {
    const { startsAt } = data;

    expect(closedForEditing(event, startsAt)).toBe(true);
    expect(closedForEditing(event, new Date(startsAt.getTime() - 1))).toBe(false);
    expect(() => editEvent(event, kept, startsAt)).toThrow(EventStartedError);
    expect(() => editEvent(event, { ...kept, venue: 'Casa Nova' }, startsAt)).toThrow(EventStartedError);
  });

  test('o rascunho nunca fica fechado para edição', () => {
    expect(closedForEditing(createDraft(data, now), data.startsAt)).toBe(false);
  });
});

describe('publicar', () => {
  const event = createDraft(data, now);

  test('o rascunho vira publicado, com os mesmos campos', () => {
    expect(publishEvent(event, now)).toEqual({ ...event, status: 'published' });
  });

  test('a data salva precisa estar no futuro', () => {
    expect(() => publishEvent(event, data.startsAt)).toThrow(StartInPastError);
  });
});

describe('excluir', () => {
  test('o rascunho se exclui', () => {
    expect(() => deleteDraft(createDraft(data, now))).not.toThrow();
  });

  test('o publicado é recusado', () => {
    expect(() => deleteDraft(publishEvent(createDraft(data, now), now))).toThrow(PublishedEventDeletionError);
  });
});

describe('o cancelado não se altera (A7 da spec da F07)', () => {
  const event = { ...createDraft(data, now), status: 'cancelled' } as const;
  const { startsAt } = data;
  const fields = { name: 'Jazz no Cais', startsAt, venue: data.venue, capacity: 80, priceCents: 15_000 };

  test('fica fechado para edição antes e depois do início', () => {
    expect(closedForEditing(event, now)).toBe(true);
    expect(closedForEditing(event, startsAt)).toBe(true);
  });

  test.each([
    ['campos válidos', fields, now],
    ['outro local', { ...fields, venue: 'Casa Nova' }, now],
    ['data no passado', { ...fields, startsAt: new Date(now.getTime() - 1) }, now],
    ['depois do início', fields, startsAt],
  ])('editar, com %s: a recusa do cancelado vem antes das outras', (_case, sent, at) => {
    expect(() => editEvent(event, sent, at)).toThrow(EventCancelledError);
  });

  test.each([
    ['antes do início', now],
    ['depois do início', startsAt],
  ])('publicar, %s: recusa', (_case, at) => {
    expect(() => publishEvent(event, at)).toThrow(EventCancelledError);
  });

  test('excluir: a recusa é a do cancelado, e não a do publicado', () => {
    expect(() => deleteDraft(event)).toThrow(EventCancelledError);
  });
});

describe('cancelar (R11)', () => {
  const draft = createDraft(data, now);
  const published = publishEvent(draft, now);

  test('o publicado vira cancelado, com os mesmos campos', () => {
    expect(cancelEvent(published)).toEqual({ ...published, status: 'cancelled' });
  });

  test('o já cancelado não tem nada a fazer', () => {
    expect(cancelEvent({ ...published, status: 'cancelled' })).toBeUndefined();
  });

  test('o rascunho é recusado: ele se exclui', () => {
    expect(() => cancelEvent(draft)).toThrow(DraftCancellationError);
  });
});
