import { describe, expect, test } from 'vitest';
import type { TicketStatus } from '@/app/sales/ticket.js';
import type { TicketOfAccount } from '@/app/sales/ticket.repository.js';
import { myTicketsView, readHighlightedTicket } from '@/in/http/pages/sales/my-tickets.model.js';

function ofAccount(id: string, status: TicketStatus): TicketOfAccount {
  return {
    ticket: { id, eventId: 'evt_1', code: 'ABCDEFGH', status, priceCents: 10000, buyer: { accountId: 'usr_1' }, checkedInAt: null },
    event: { id: 'evt_1', name: 'Jazz', startsAt: new Date('2099-01-31T21:00:00-03:00') },
  };
}

describe('a página "Meus ingressos"', () => {
  test('cada ingresso com o evento (endereço da página dele), a data, o rótulo do status e o código, na ordem recebida (M21)', () => {
    const view = myTicketsView({ tickets: [ofAccount('tkt_a', 'pending'), ofAccount('tkt_b', 'confirmed')] }, '');

    expect(view.title).toBe('Meus ingressos');
    expect(view.tickets).toStrictEqual([
      {
        eventPath: '/events/evt_1',
        eventName: 'Jazz',
        startsAt: '31/01/2099 às 21:00',
        status: 'Pendente',
        code: 'ABCDEFGH',
        pending: true,
        eventCancelled: false,
        highlighted: false,
      },
      {
        eventPath: '/events/evt_1',
        eventName: 'Jazz',
        startsAt: '31/01/2099 às 21:00',
        status: 'Confirmado',
        code: 'ABCDEFGH',
        pending: false,
        eventCancelled: false,
        highlighted: false,
      },
    ]);
  });

  test.each([
    ['pending', 'Pendente', true],
    ['confirmed', 'Confirmado', false],
    ['declined', 'Recusado', false],
  ] as const)('%s: "%s", com o aviso do pendente só nele (A13, M19, M20)', (status, label, pending) => {
    const [ticket] = myTicketsView({ tickets: [ofAccount('tkt_a', status)] }, '').tickets;

    expect(ticket).toMatchObject({ status: label, pending });
  });

  test.each([
    ['pending', 'Pendente', false],
    ['confirmed', 'Confirmado', false],
    ['declined', 'Recusado', false],
    ['cancelled', 'Cancelado', true],
    ['refunded', 'Estornado', true],
  ] as const)('%s: "%s", com a linha do evento cancelado só no cancelado e no estornado (F07-M11)', (status, label, eventCancelled) => {
    const [ticket] = myTicketsView({ tickets: [ofAccount('tkt_a', status)] }, '').tickets;

    expect(ticket).toMatchObject({ status: label, eventCancelled });
  });

  test('sem ingressos: a lista vazia (M22)', () => {
    expect(myTicketsView({ tickets: [] }, 'tkt_a').tickets).toEqual([]);
  });

  test('só o ingresso da lista com o id de ?ticket= fica em destaque (M24)', () => {
    const tickets = [ofAccount('tkt_a', 'pending'), ofAccount('tkt_b', 'pending')];

    expect(myTicketsView({ tickets }, 'tkt_b').tickets.map(({ highlighted }) => highlighted)).toEqual([false, true]);
    expect(myTicketsView({ tickets }, 'tkt_outro').tickets.some(({ highlighted }) => highlighted)).toBe(false);
  });
});

describe('o ?ticket= do endereço', () => {
  test('como veio', () => {
    expect(readHighlightedTicket({ ticket: 'tkt_a' })).toBe('tkt_a');
  });

  test.each([[{}], [{ ticket: ['tkt_a', 'tkt_a'] }], [undefined], [null]])('ausente ou repetido %j: nenhum', (query) => {
    expect(readHighlightedTicket(query)).toBe('');
  });
});
