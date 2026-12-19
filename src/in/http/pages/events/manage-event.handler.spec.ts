import { expect, onTestFinished, test, vi } from 'vitest';
import { AuthenticateSessionUseCase } from '@/app/accounts/authenticate-session.usecase.js';
import { openSession } from '@/app/accounts/session.js';
import { GetDashboardUseCase } from '@/app/dashboard/get-dashboard.usecase.js';
import { StartInPastError } from '@/app/events/errors.js';
import { createDraft, publishEvent } from '@/app/events/event.js';
import { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { CapacityBelowOccupiedError } from '@/app/sales/errors.js';
import { GetTicketUseCase } from '@/app/sales/get-ticket.usecase.js';
import { UpdateEventUseCase } from '@/app/sales/update-event.usecase.js';
import { describeError } from '@/describe-error.js';
import { ManageEventPage } from '@/in/http/pages/events/event-page.js';
import { ManageEventHandler } from '@/in/http/pages/events/manage-event.handler.js';
import { registerPages } from '@/in/http/pages/pages.routes.js';
import { createServer } from '@/in/http/server.js';
import { SessionInMemoryRepository } from '../../../../../tests/_shared/fakes/accounts/session.in-memory.js';
import { EventInMemoryRepository } from '../../../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../../../tests/_shared/fakes/sales/ticket.in-memory.js';
import { InMemoryUnitOfWork } from '../../../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

async function setUp() {
  const sessions = new SessionInMemoryRepository([{ id: 'usr_1', role: 'organizer', name: 'Olga' }]);
  const { token, session } = openSession('usr_1', new Date());
  await sessions.save(session);
  const events = new EventInMemoryRepository();
  const event = createDraft(
    {
      organizerId: 'usr_1',
      name: 'Jazz',
      startsAt: new Date('2099-01-31T21:00:00-03:00'),
      venue: 'Sala',
      capacity: 50,
      priceCents: 1000,
    },
    new Date(),
  );
  await events.save(event);
  const tickets = new TicketInMemoryRepository(new Map());
  const updateEvent = new UpdateEventUseCase(events, tickets, new InMemoryUnitOfWork());
  tickets.sales.set(event.id, {
    event: { capacity: 50, status: 'draft' },
    occupied: 0,
    confirmed: 0,
    pending: 0,
    checkedIn: 0,
    revenueCents: 0,
    refunded: 0,
  });
  const handler = new ManageEventHandler(
    new GetEventUseCase(events),
    updateEvent,
    new GetTicketUseCase(tickets),
    new ManageEventPage(new GetDashboardUseCase(events, tickets)),
  );
  const server = createServer({ handlerTimeoutMs: 1000 }, describeError, { apiKey: 'chave' });
  server.log.level = 'silent';
  onTestFinished(() => server.close());
  registerPages(server, new AuthenticateSessionUseCase(sessions), {
    public: [],
    organizer: [{ method: 'POST', url: '/events/:id', handler: handler.submit }],
    participant: [],
  });
  const submit = (fields: Readonly<Record<string, string>>) =>
    server.inject({
      method: 'POST',
      url: `/organizer/events/${event.id}`,
      cookies: { catraca_session: token },
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams(fields).toString(),
    });
  return { events, event, updateEvent, submit };
}

test('a data que passa entre a conferência e a gravação volta à página de gestão, com a mensagem', async () => {
  const { updateEvent, submit } = await setUp();
  vi.spyOn(updateEvent, 'execute').mockRejectedValue(new StartInPastError());

  const response = await submit({ name: 'Trocado', startsAt: '2099-01-31T21:00', venue: 'Sala', capacity: '50', price: '10' });

  expect(response.statusCode).toBe(422);
  expect(response.body).toContain('A data de início precisa estar no futuro.');
  expect(response.body).toContain('<h1>Jazz</h1>');
  expect(response.body).toContain('value="Trocado"');
});

test('publicado entre a leitura do formulário e a trava, com outro local: 422 na gestão do publicado, com a recusa', async () => {
  const { events, event, submit } = await setUp();
  const lockOwned = events.lockOwned.bind(events);
  vi.spyOn(events, 'lockOwned').mockImplementation(async (id, organizerId) => {
    await events.update(publishEvent(event, new Date()));
    return lockOwned(id, organizerId);
  });

  const response = await submit({ name: 'Trocado', startsAt: '2099-01-31T21:00', venue: 'Outra sala', capacity: '50', price: '10' });

  expect(response.statusCode).toBe(422);
  expect(response.body).toContain(
    '<p class="error" role="alert">Para mudar a data ou o local, cancele este evento e crie outro.</p>',
  );
  expect(response.body).toContain('Publicado');
  expect(response.body).toContain('value="Trocado"');
  expect(events.saved).toEqual([{ ...event, status: 'published' }]);
});

test('cancelado entre a leitura do formulário e a trava: 422 na gestão do cancelado, com a recusa e sem o formulário', async () => {
  const { events, event, submit } = await setUp();
  const cancelled = { ...event, status: 'cancelled' } as const;
  const lockOwned = events.lockOwned.bind(events);
  vi.spyOn(events, 'lockOwned').mockImplementation(async (id, organizerId) => {
    await events.update(cancelled);
    return lockOwned(id, organizerId);
  });

  const response = await submit({ name: 'Trocado', startsAt: '2099-01-31T21:00', venue: 'Sala', capacity: '50', price: '10' });

  expect(response.statusCode).toBe(422);
  expect(response.body).toContain('<p class="error" role="alert">O evento foi cancelado e não pode mais ser alterado.</p>');
  expect(response.body).toContain('Cancelado');
  expect(response.body).not.toContain('Trocado');
  expect(events.saved).toEqual([cancelled]);
});

test('lotação abaixo das vagas ocupadas volta à página de gestão, com a mensagem no campo da lotação', async () => {
  const { updateEvent, submit } = await setUp();
  vi.spyOn(updateEvent, 'execute').mockRejectedValue(new CapacityBelowOccupiedError(2));

  const response = await submit({ name: 'Trocado', startsAt: '2099-01-31T21:00', venue: 'Sala', capacity: '1', price: '10' });

  expect(response.statusCode).toBe(422);
  expect(response.body).toContain(
    '<p class="error" id="capacity-error">A lotação não pode ser menor que 2: é o número de ingressos vendidos ou com pagamento em análise.</p>',
  );
  expect(response.body).toContain('value="1"');
  expect(response.body).toContain('<h1>Jazz</h1>');
});
