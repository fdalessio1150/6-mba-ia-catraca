import { describe, expect, test } from 'vitest';
import { ListMyTicketsUseCase } from '@/app/sales/list-my-tickets.usecase.js';
import type { Ticket } from '@/app/sales/ticket.js';
import type { TicketOfAccount } from '@/app/sales/ticket.repository.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';

function ofAccount(id: string, buyer: Ticket['buyer']): TicketOfAccount {
  return {
    ticket: { id, eventId: 'evt_1', code: 'ABCDEFGH', status: 'pending', priceCents: 10000, buyer, checkedInAt: null },
    event: { id: 'evt_1', name: 'Jazz', startsAt: new Date('2099-01-31T21:00:00-03:00'), status: 'published' },
  };
}

describe('os ingressos da conta (M21, M23)', () => {
  test('os do repositório para a conta, na ordem dele, com o evento de cada um', async () => {
    const tickets = new TicketInMemoryRepository(new Map());
    const newer = ofAccount('tkt_newer', { accountId: 'usr_1' });
    const older = ofAccount('tkt_older', { accountId: 'usr_1' });
    tickets.ofAccounts.push(newer, ofAccount('tkt_other', { accountId: 'usr_2' }), older);

    expect(await new ListMyTicketsUseCase(tickets).execute({ accountId: 'usr_1' })).toStrictEqual({
      tickets: [newer, older],
    });
    expect(tickets.listedAccounts).toEqual(['usr_1']);
  });

  test('a conta sem ingressos: a lista vazia (M22)', async () => {
    const tickets = new TicketInMemoryRepository(new Map());
    tickets.ofAccounts.push(ofAccount('tkt_api', { email: 'ana@example.com' }));

    expect(await new ListMyTicketsUseCase(tickets).execute({ accountId: 'usr_1' })).toStrictEqual({ tickets: [] });
  });
});
