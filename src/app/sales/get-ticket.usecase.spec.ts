import { describe, expect, test } from 'vitest';
import { TicketNotFoundError } from '@/app/sales/errors.js';
import { GetTicketUseCase } from '@/app/sales/get-ticket.usecase.js';
import type { Ticket } from '@/app/sales/ticket.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';

const ticket: Ticket = {
  id: 'tkt_aaaaaaaaaaaaaaaa',
  eventId: 'evt_bbbbbbbbbbbbbbbb',
  code: 'ABCD2345',
  status: 'confirmed',
  priceCents: 10000,
  buyer: { email: 'ana@example.com' },
  checkedInAt: null,
};

function setup(...stored: Ticket[]) {
  const tickets = new TicketInMemoryRepository(new Map());
  tickets.saved.push(...stored);
  return { useCase: new GetTicketUseCase(tickets), tickets };
}

describe('ingresso que existe (M15)', () => {
  test('devolve só o que o parceiro vê: id, código, evento, status e se fez check-in', async () => {
    const { useCase } = setup(ticket);

    expect(await useCase.execute({ ticketId: ticket.id })).toStrictEqual({
      ticketId: ticket.id,
      code: 'ABCD2345',
      eventId: ticket.eventId,
      status: 'confirmed',
      checkedIn: false,
    });
  });

  test('checkedIn vem de checked_in_at não nulo', async () => {
    const { useCase } = setup({ ...ticket, checkedInAt: new Date('2099-01-31T21:05:00Z') });

    expect(await useCase.execute({ ticketId: ticket.id })).toMatchObject({ checkedIn: true });
  });

  test('de qualquer comprador: e-mail ou conta', async () => {
    const byAccount = { ...ticket, id: 'tkt_cccccccccccccccc', buyer: { accountId: 'usr_1' } };
    const { useCase } = setup(ticket, byAccount);

    expect(await useCase.execute({ ticketId: byAccount.id })).toMatchObject({ ticketId: byAccount.id });
  });
});

describe('ingresso que não existe (M16)', () => {
  test('id no formato, sem ingresso: não encontrado', async () => {
    const { useCase } = setup(ticket);

    await expect(useCase.execute({ ticketId: 'tkt_naoexiste0000000' })).rejects.toBeInstanceOf(TicketNotFoundError);
  });

  test.each(['abc', '\0', 'tkt_curto', 'evt_aaaaaaaaaaaaaaaa', 'tkt_aaaaaaaaaaaaaaaaa', ''])(
    'id %j fora do formato não chega ao repositório',
    async (ticketId) => {
      const { useCase, tickets } = setup(ticket);

      await expect(useCase.execute({ ticketId })).rejects.toBeInstanceOf(TicketNotFoundError);

      expect(tickets.lookups).toEqual([]);
    },
  );
});
