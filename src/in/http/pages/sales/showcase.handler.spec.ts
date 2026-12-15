import { expect, onTestFinished, test } from 'vitest';
import { AuthenticateSessionUseCase } from '@/app/accounts/authenticate-session.usecase.js';
import type { Event } from '@/app/events/event.js';
import { ListEventsOnSaleUseCase } from '@/app/sales/list-events-on-sale.usecase.js';
import { describeError } from '@/describe-error.js';
import { registerPages } from '@/in/http/pages/pages.routes.js';
import { ShowcaseHandler } from '@/in/http/pages/sales/showcase.handler.js';
import { createServer } from '@/in/http/server.js';
import { SessionInMemoryRepository } from '../../../../../tests/_shared/fakes/accounts/session.in-memory.js';
import { EventInMemoryRepository } from '../../../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../../../tests/_shared/fakes/sales/ticket.in-memory.js';

function event(id: string, chosen: Partial<Event> = {}): Event {
  return {
    id,
    organizerId: 'usr_1',
    name: id,
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity: 5,
    priceCents: 10000,
    status: 'published',
    ...chosen,
  };
}

/** The showcase with the events that the rule "on sale" returns, and the seats taken of each. */
async function openShowcase(onSale: readonly Event[], occupied: Readonly<Record<string, number>> = {}) {
  const events = new EventInMemoryRepository();
  events.onSale.push(...onSale);
  const tickets = new TicketInMemoryRepository(new Map(Object.entries(occupied)));
  const handler = new ShowcaseHandler(new ListEventsOnSaleUseCase(events, tickets));
  const server = createServer({ handlerTimeoutMs: 1000 }, describeError, { apiKey: 'chave' });
  server.log.level = 'silent';
  onTestFinished(() => server.close());
  registerPages(server, new AuthenticateSessionUseCase(new SessionInMemoryRepository([])), {
    public: [{ method: 'GET', url: '/', handler: handler.show }],
    organizer: [],
    participant: [],
  });
  return server.inject({ method: 'GET', url: '/' });
}

test('nenhum evento à venda: 200, com o aviso e sem lista (M3)', async () => {
  const response = await openShowcase([]);

  expect(response.statusCode).toBe(200);
  expect(response.body).toContain('Nenhum evento à venda no momento.');
  expect(response.body).not.toContain('<ul');
});

test('cada evento com nome (link para a página dele), data, local e preço, na ordem da consulta (M1)', async () => {
  const response = await openShowcase([
    event('evt_near', { name: 'Antes', startsAt: new Date('2098-06-01T21:00:00-03:00'), priceCents: 8050 }),
    event('evt_far', { name: 'Depois', venue: 'Sala <b>' }),
  ]);

  expect(response.statusCode).toBe(200);
  expect(response.body).not.toContain('Nenhum evento à venda no momento.');
  expect(response.body).toContain('<a href="/events/evt_near">Antes</a>');
  expect(response.body).toContain('<a href="/events/evt_far">Depois</a>');
  expect(response.body.indexOf('Antes')).toBeLessThan(response.body.indexOf('Depois'));
  expect(response.body).toContain('01/06/2098 às 21:00');
  expect(response.body).toContain('31/01/2099 às 21:00');
  expect(response.body).toContain('R$ 80,50');
  expect(response.body).toContain('R$ 100,00');
  expect(response.body).toContain('Sala &lt;b&gt;');
});

test('o evento sem vaga continua na lista, com "Ingressos esgotados"; o que tem vaga, sem (M4)', async () => {
  const response = await openShowcase([event('evt_full', { capacity: 2 }), event('evt_free', { capacity: 2 })], {
    evt_full: 2,
    evt_free: 1,
  });

  expect(response.statusCode).toBe(200);
  const cards = response.body.split('<li>').slice(1);
  expect(cards).toHaveLength(2);
  expect(cards[0]).toContain('/events/evt_full');
  expect(cards[0]).toContain('Ingressos esgotados');
  expect(cards[1]).toContain('/events/evt_free');
  expect(cards[1]).not.toContain('Ingressos esgotados');
});
