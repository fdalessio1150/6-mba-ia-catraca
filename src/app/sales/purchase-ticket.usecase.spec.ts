import { describe, expect, test } from 'vitest';
import type { Event } from '@/app/events/event.js';
import { EventNotAvailableError, SoldOutError } from '@/app/sales/errors.js';
import type { PaymentDecision, PaymentGateway } from '@/app/sales/payment.gateway.js';
import { PurchaseTicketUseCase } from '@/app/sales/purchase-ticket.usecase.js';
import { ChargeInMemoryRepository } from '../../../tests/_shared/fakes/sales/charge.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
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

const decision: PaymentDecision = { approved: true, respondAt: new Date('2099-01-01T00:00:03Z') };

class FixedGateway implements PaymentGateway {
  readonly cards: string[] = [];

  decide(cardNumber: string): PaymentDecision {
    this.cards.push(cardNumber);
    return decision;
  }
}

function setup(occupied: number, onSale: readonly Event[] = [event]) {
  const events = new EventInMemoryRepository();
  events.onSale.push(...onSale);
  const tickets = new TicketInMemoryRepository(new Map([[event.id, occupied]]));
  const charges = new ChargeInMemoryRepository();
  const gateway = new FixedGateway();
  const useCase = new PurchaseTicketUseCase(events, tickets, charges, gateway, new InMemoryUnitOfWork());
  return { useCase, tickets, charges, gateway, events };
}

const purchase = { eventId: event.id, cardNumber: '4000000000000001', buyer: { email: 'ana@example.com' } };

describe('com vaga (R06)', () => {
  test('grava o ingresso pendente com o preço do evento e a cobrança que o gateway decidiu, e devolve o que o parceiro vê', async () => {
    const { useCase, tickets, charges } = setup(1);

    const output = await useCase.execute(purchase);

    const [ticket] = tickets.saved;
    expect(tickets.saved).toHaveLength(1);
    expect(ticket).toMatchObject({
      eventId: event.id,
      status: 'pending',
      priceCents: 10000,
      buyer: { email: 'ana@example.com' },
    });
    expect(output).toEqual({ ticketId: ticket?.id, code: ticket?.code, status: 'pending' });
    expect(charges.saved).toEqual([{ ticketId: ticket?.id, approved: true, respondAt: decision.respondAt }]);
  });

  test('o comprador pode ser a conta do participante', async () => {
    const { useCase, tickets } = setup(0);

    await useCase.execute({ ...purchase, buyer: { accountId: 'usr_9' } });

    expect(tickets.saved[0]?.buyer).toEqual({ accountId: 'usr_9' });
  });

  test('as vagas são contadas só para o evento comprado', async () => {
    const { useCase, tickets } = setup(0);

    await useCase.execute(purchase);

    expect(tickets.queries).toEqual([[event.id]]);
  });

  test('o número do cartão só vai ao gateway: não fica no ingresso nem na cobrança', async () => {
    const { useCase, tickets, charges, gateway } = setup(0);

    await useCase.execute(purchase);

    expect(gateway.cards).toEqual(['4000000000000001']);
    expect(JSON.stringify([tickets.saved, charges.saved])).not.toContain('4000000000000001');
  });

  test('duas compras iguais criam dois ingressos (A18)', async () => {
    const { useCase, tickets } = setup(0);

    const [first, second] = [await useCase.execute(purchase), await useCase.execute(purchase)];

    expect(tickets.saved).toHaveLength(2);
    expect(first.ticketId).not.toBe(second.ticketId);
    expect(first.code).not.toBe(second.code);
  });
});

describe('sem vaga (R07)', () => {
  test('ocupadas igual à lotação: esgotado, nada gravado, o gateway nem é chamado', async () => {
    const { useCase, tickets, charges, gateway } = setup(2);

    await expect(useCase.execute(purchase)).rejects.toBeInstanceOf(SoldOutError);

    expect(tickets.saved).toEqual([]);
    expect(charges.saved).toEqual([]);
    expect(gateway.cards).toEqual([]);
  });
});

describe('evento que não está à venda', () => {
  test('inexistente, rascunho ou começado: a consulta "à venda" não o devolve', async () => {
    const { useCase, tickets, events } = setup(0, []);

    await expect(useCase.execute(purchase)).rejects.toBeInstanceOf(EventNotAvailableError);

    expect(events.lockedOnSale).toEqual([event.id]);
    expect(tickets.queries).toEqual([]);
    expect(tickets.saved).toEqual([]);
  });

  test.each(['abc', 'xyz', '\0', 'evt_curto', 'tkt_aaaaaaaaaaaaaaaa', ''])(
    'id %j fora do formato não chega ao banco',
    async (eventId) => {
      const { useCase, events } = setup(0);

      await expect(useCase.execute({ ...purchase, eventId })).rejects.toBeInstanceOf(EventNotAvailableError);

      expect(events.lockedOnSale).toEqual([]);
    },
  );
});

test("repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação", async () => {
  const events = new EventInMemoryRepository();
  events.onSale.push(event);
  const unitOfWork = new InMemoryUnitOfWork();
  const signal = new AbortController().signal;
  const useCase = new PurchaseTicketUseCase(
    events,
    new TicketInMemoryRepository(new Map([[event.id, 0]])),
    new ChargeInMemoryRepository(),
    new FixedGateway(),
    unitOfWork,
  );

  await useCase.execute({ ...purchase, signal });

  expect(unitOfWork.signals).toEqual([signal]);
});
