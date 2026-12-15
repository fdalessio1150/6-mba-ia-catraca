import { describe, expect, test } from 'vitest';
import type { Event } from '@/app/events/event.js';
import { ApplyDuePaymentUseCase } from '@/app/sales/apply-due-payment.usecase.js';
import type { Charge } from '@/app/sales/charge.repository.js';
import type { Ticket } from '@/app/sales/ticket.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { ChargeInMemoryRepository } from '../../../tests/_shared/fakes/sales/charge.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

const event: Event = {
  id: 'evt_aaaaaaaaaaaaaaaa',
  organizerId: 'usr_1',
  name: 'Jazz',
  startsAt: new Date('2099-01-31T21:00:00-03:00'),
  venue: 'Bar do Porto',
  capacity: 2,
  priceCents: 10000,
  status: 'published',
};

function ticket(id: string, status: Ticket['status'] = 'pending'): Ticket {
  return { id, eventId: event.id, code: 'ABCDEFGH', status, priceCents: 10000, buyer: { email: 'ana@example.com' }, checkedInAt: null };
}

function charge(ticketId: string, approved: boolean): Charge {
  return { ticketId, approved, respondAt: new Date('2099-01-01T00:00:03Z') };
}

function setup(tickets: readonly Ticket[], due: readonly Charge[]) {
  const events = new EventInMemoryRepository();
  // Published and started: the event is not on sale any more, and the answer is applied all the same (A20).
  events.saved.push(event);
  const ticketRepository = new TicketInMemoryRepository(new Map());
  ticketRepository.saved.push(...tickets);
  const charges = new ChargeInMemoryRepository();
  charges.due.push(...due);
  const useCase = new ApplyDuePaymentUseCase(events, ticketRepository, charges, new InMemoryUnitOfWork());
  return { useCase, events, tickets: ticketRepository, charges };
}

describe('a resposta aprova ou recusa o pendente (M17, M18)', () => {
  test('aprovada: o ingresso fica confirmado, e a cobrança, processada', async () => {
    const { useCase, tickets, charges } = setup([ticket('tkt_1')], [charge('tkt_1', true)]);

    const output = await useCase.execute({ taken: new Set() });

    expect(output).toEqual({ result: 'applied', ticketId: 'tkt_1', status: 'confirmed' });
    expect(tickets.saved.map(({ status }) => status)).toEqual(['confirmed']);
    expect(charges.processed).toEqual(['tkt_1']);
  });

  test('recusada: o ingresso fica recusado, e a cobrança, processada', async () => {
    const { useCase, tickets, charges } = setup([ticket('tkt_1')], [charge('tkt_1', false)]);

    const output = await useCase.execute({ taken: new Set() });

    expect(output).toEqual({ result: 'applied', ticketId: 'tkt_1', status: 'declined' });
    expect(tickets.saved.map(({ status }) => status)).toEqual(['declined']);
    expect(charges.processed).toEqual(['tkt_1']);
  });

  test('trava o evento do ingresso pelo id, sem a regra "à venda"', async () => {
    const { useCase, events } = setup([ticket('tkt_1')], [charge('tkt_1', true)]);

    await useCase.execute({ taken: new Set() });

    expect(events.lockedForPayment).toEqual([event.id]);
    expect(events.lockedOnSale).toEqual([]);
  });
});

describe('nada a fazer', () => {
  test('sem cobrança vencida, devolve "nothing-to-do" e não mexe em nada', async () => {
    const { useCase, tickets, charges, events } = setup([ticket('tkt_1')], []);

    const output = await useCase.execute({ taken: new Set() });

    expect(output).toEqual({ result: 'nothing-to-do' });
    expect(tickets.saved.map(({ status }) => status)).toEqual(['pending']);
    expect(charges.processed).toEqual([]);
    expect(events.lockedForPayment).toEqual([]);
  });
});

describe('o ingresso já saiu de pending (M21)', () => {
  test.each(['confirmed', 'declined'] as const)(
    'ingresso %s: nada muda, a cobrança fica processada e a resposta é "ignored"',
    async (status) => {
      const { useCase, tickets, charges } = setup([ticket('tkt_1', status)], [charge('tkt_1', status !== 'confirmed')]);

      const output = await useCase.execute({ taken: new Set() });

      expect(output).toEqual({ result: 'ignored', ticketId: 'tkt_1' });
      expect(tickets.saved.map((saved) => saved.status)).toEqual([status]);
      expect(charges.processed).toEqual(['tkt_1']);
    },
  );
});

describe('a varredura lembra o que já pegou (A12)', () => {
  test('anota o ingresso que pegou, e a próxima chamada da mesma varredura pega outro', async () => {
    const { useCase, charges } = setup(
      [ticket('tkt_1'), ticket('tkt_2')],
      [charge('tkt_1', true), charge('tkt_2', false)],
    );
    const taken = new Set<string>();

    await useCase.execute({ taken });
    await useCase.execute({ taken });

    expect(charges.processed).toEqual(['tkt_1', 'tkt_2']);
    expect([...taken]).toEqual(['tkt_1', 'tkt_2']);
  });

  test('uma falha deixa o ingresso anotado: a mesma varredura não o pega de novo, e a seguinte pega', async () => {
    const { useCase, tickets, charges, events } = setup(
      [ticket('tkt_1'), ticket('tkt_2')],
      [charge('tkt_1', true), charge('tkt_2', true)],
    );
    events.saved.length = 0;
    const taken = new Set<string>();

    // No event to lock: the first charge fails.
    await expect(useCase.execute({ taken })).rejects.toThrow('tkt_1');
    expect([...taken]).toEqual(['tkt_1']);
    events.saved.push(event);
    const next = await useCase.execute({ taken });

    expect(next).toMatchObject({ result: 'applied', ticketId: 'tkt_2' });
    expect(await useCase.execute({ taken })).toEqual({ result: 'nothing-to-do' });
    expect(tickets.saved.map(({ status }) => status)).toEqual(['pending', 'confirmed']);
    // The next sweep starts with nothing taken, and tries the charge again.
    expect(await useCase.execute({ taken: new Set() })).toMatchObject({ result: 'applied', ticketId: 'tkt_1' });
    expect(charges.processed).toEqual(['tkt_2', 'tkt_1']);
  });
});
