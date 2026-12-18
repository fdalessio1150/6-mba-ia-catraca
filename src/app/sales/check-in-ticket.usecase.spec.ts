import { describe, expect, test, vi } from 'vitest';
import { EventNotFoundError } from '@/app/events/errors.js';
import { createDraft, publishEvent } from '@/app/events/event.js';
import { CheckInTicketUseCase } from '@/app/sales/check-in-ticket.usecase.js';
import type { Ticket } from '@/app/sales/ticket.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

const event = publishEvent(
  createDraft(
    {
      organizerId: 'usr_1',
      name: 'Jazz',
      startsAt: new Date('2099-01-31T21:00:00-03:00'),
      venue: 'Bar do Porto',
      capacity: 50,
      priceCents: 10000,
    },
    new Date(),
  ),
  new Date(),
);

const confirmed: Ticket = {
  id: 'tkt_aaaaaaaaaaaaaaaa',
  eventId: event.id,
  code: 'K7Q2M9XA',
  status: 'confirmed',
  priceCents: 10000,
  buyer: { email: 'ana@example.com' },
  checkedInAt: null,
};

async function setUp(...stored: Ticket[]) {
  const events = new EventInMemoryRepository();
  await events.save(event);
  const tickets = new TicketInMemoryRepository(new Map());
  tickets.saved.push(...stored);
  const unitOfWork = new InMemoryUnitOfWork();
  return { events, tickets, unitOfWork, checkIn: new CheckInTicketUseCase(events, tickets, unitOfWork) };
}

const owner = { eventId: event.id, organizerId: 'usr_1' };

describe('liberado (M1)', () => {
  test('marca o check-in com a hora do app e devolve o id do ingresso', async () => {
    const { tickets, checkIn } = await setUp(confirmed);
    const before = Date.now();

    const output = await checkIn.execute({ ...owner, code: 'K7Q2M9XA' });

    expect(output).toStrictEqual({ outcome: 'allowed', ticketId: confirmed.id });
    const [saved] = tickets.saved;
    expect(saved?.checkedInAt?.getTime()).toBeGreaterThanOrEqual(before);
    expect(saved?.checkedInAt?.getTime()).toBeLessThanOrEqual(Date.now());
  });

  test('o código digitado em minúsculas e com espaços nas pontas é buscado já convertido (M9)', async () => {
    const { tickets, checkIn } = await setUp(confirmed);

    const output = await checkIn.execute({ ...owner, code: '  k7q2m9xa  ' });

    expect(output).toStrictEqual({ outcome: 'allowed', ticketId: confirmed.id });
    expect(tickets.inEventLookups).toEqual([[event.id, 'K7Q2M9XA']]);
  });

  test('a linha que não muda, com o evento travado, é erro inesperado (A9)', async () => {
    const { tickets, checkIn } = await setUp(confirmed);
    vi.spyOn(tickets, 'markCheckedIn').mockResolvedValue(false);

    await expect(checkIn.execute({ ...owner, code: 'K7Q2M9XA' })).rejects.toThrow(Error);
  });
});

describe('recusas, sem mudar o ingresso', () => {
  test('já utilizado (M2): a hora do check-in não muda', async () => {
    const checkedInAt = new Date('2099-01-31T21:05:00-03:00');
    const used = { ...confirmed, checkedInAt };
    const { tickets, checkIn } = await setUp(used);

    expect(await checkIn.execute({ ...owner, code: 'K7Q2M9XA' })).toStrictEqual({
      outcome: 'already_used',
      ticketId: used.id,
    });
    expect(tickets.saved).toEqual([used]);
  });

  test.each(['pending', 'declined'] as const)('%s: não confirmado (M4, M5)', async (status) => {
    const ticket = { ...confirmed, status };
    const { tickets, checkIn } = await setUp(ticket);

    expect(await checkIn.execute({ ...owner, code: 'K7Q2M9XA' })).toStrictEqual({
      outcome: 'not_confirmed',
      ticketId: ticket.id,
    });
    expect(tickets.saved).toEqual([ticket]);
  });

  test('código que não existe (M6): inválido, sem id', async () => {
    const { checkIn } = await setUp(confirmed);

    expect(await checkIn.execute({ ...owner, code: 'ZZZZZZZZ' })).toStrictEqual({ outcome: 'invalid' });
  });

  test('o código de um ingresso de outro evento, mesmo com check-in (M7): inválido, e ele não muda', async () => {
    const other = { ...confirmed, eventId: 'evt_cccccccccccccccc', checkedInAt: new Date() };
    const { tickets, checkIn } = await setUp(other);

    expect(await checkIn.execute({ ...owner, code: 'K7Q2M9XA' })).toStrictEqual({ outcome: 'invalid' });
    expect(tickets.saved).toEqual([other]);
  });

  test.each(['', '   ', 'ABCD EFGH', 'ABCD', '\u0000ABCDEFG', '<b>ZZZZZZZZ</b>'])(
    'fora do formato, %j (M8): inválido, sem consultar o ingresso',
    async (code) => {
      const { tickets, checkIn } = await setUp(confirmed);

      expect(await checkIn.execute({ ...owner, code })).toStrictEqual({ outcome: 'invalid' });
      expect(tickets.inEventLookups).toEqual([]);
    },
  );
});

describe('evento cancelado (F07, M19, M20)', () => {
  const checkedInAt = new Date('2099-01-31T21:05:00-03:00');

  async function setUpCancelled(...stored: Ticket[]) {
    const context = await setUp(...stored);
    await context.events.update({ ...event, status: 'cancelled' });
    return context;
  }

  test.each([
    ['estornado', { status: 'refunded', checkedInAt: null }],
    ['estornado, com check-in', { status: 'refunded', checkedInAt }],
    ['cancelado', { status: 'cancelled', checkedInAt: null }],
    ['recusado', { status: 'declined', checkedInAt: null }],
  ] as const)('%s: evento cancelado, com o id, sem mudar o ingresso', async (_case, change) => {
    const ticket = { ...confirmed, ...change };
    const { tickets, checkIn } = await setUpCancelled(ticket);

    expect(await checkIn.execute({ ...owner, code: 'K7Q2M9XA' })).toStrictEqual({
      outcome: 'event_cancelled',
      ticketId: ticket.id,
    });
    expect(tickets.saved).toEqual([ticket]);
  });

  test.each(['ZZZZZZZZ', 'ABCD'])('%s, que não é de ingresso do evento: inválido, sem id', async (code) => {
    const { checkIn } = await setUpCancelled({ ...confirmed, status: 'refunded' });

    expect(await checkIn.execute({ ...owner, code })).toStrictEqual({ outcome: 'invalid' });
  });
});

describe('o evento do dono, travado (A8, A9)', () => {
  test('de outro organizador, ou que não existe: não encontrado, sem consultar o ingresso', async () => {
    const { tickets, checkIn } = await setUp(confirmed);

    await expect(checkIn.execute({ ...owner, organizerId: 'usr_2', code: 'K7Q2M9XA' })).rejects.toThrow(
      EventNotFoundError,
    );
    await expect(
      checkIn.execute({ eventId: 'evt_naoexiste0000000', organizerId: 'usr_1', code: 'K7Q2M9XA' }),
    ).rejects.toThrow(EventNotFoundError);
    expect(tickets.inEventLookups).toEqual([]);
    expect(tickets.saved).toEqual([confirmed]);
  });

  test('o evento é travado pelo dono antes de buscar o ingresso', async () => {
    const { events, tickets, checkIn } = await setUp(confirmed);
    const order: string[] = [];
    const lockOwned = events.lockOwned.bind(events);
    const lock = vi.spyOn(events, 'lockOwned').mockImplementation(async (id, organizerId) => {
      order.push('lock');
      return lockOwned(id, organizerId);
    });
    const findInEvent = tickets.findInEvent.bind(tickets);
    vi.spyOn(tickets, 'findInEvent').mockImplementation(async (eventId, code) => {
      order.push('find');
      return findInEvent(eventId, code);
    });

    await checkIn.execute({ ...owner, code: 'K7Q2M9XA' });

    expect(order).toEqual(['lock', 'find']);
    expect(lock).toHaveBeenCalledWith(event.id, 'usr_1');
  });

  test('repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação', async () => {
    const { unitOfWork, checkIn } = await setUp(confirmed);
    const signal = new AbortController().signal;

    await checkIn.execute({ ...owner, code: 'K7Q2M9XA', signal });

    expect(unitOfWork.signals).toEqual([signal]);
  });
});
