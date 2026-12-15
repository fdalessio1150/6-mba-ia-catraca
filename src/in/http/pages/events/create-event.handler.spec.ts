import { expect, onTestFinished, test, vi } from 'vitest';
import { AuthenticateSessionUseCase } from '@/app/accounts/authenticate-session.usecase.js';
import { openSession } from '@/app/accounts/session.js';
import { CreateEventUseCase } from '@/app/events/create-event.usecase.js';
import { StartInPastError } from '@/app/events/errors.js';
import { describeError } from '@/describe-error.js';
import { CreateEventHandler } from '@/in/http/pages/events/create-event.handler.js';
import { registerPages } from '@/in/http/pages/pages.routes.js';
import { createServer } from '@/in/http/server.js';
import { SessionInMemoryRepository } from '../../../../../tests/_shared/fakes/accounts/session.in-memory.js';
import { EventInMemoryRepository } from '../../../../../tests/_shared/fakes/events/event.in-memory.js';

test('a data que passa entre a conferência do formulário e a gravação volta ao formulário, com a mensagem', async () => {
  const sessions = new SessionInMemoryRepository([{ id: 'usr_1', role: 'organizer', name: 'Olga' }]);
  const { token, session } = openSession('usr_1', new Date());
  await sessions.save(session);
  const createEvent = new CreateEventUseCase(new EventInMemoryRepository());
  vi.spyOn(createEvent, 'execute').mockRejectedValue(new StartInPastError());
  const server = createServer({ handlerTimeoutMs: 1000 }, describeError, { apiKey: 'chave' });
  server.log.level = 'silent';
  onTestFinished(() => server.close());
  registerPages(server, new AuthenticateSessionUseCase(sessions), {
    public: [],
    organizer: [{ method: 'POST', url: '/events', handler: new CreateEventHandler(createEvent).submit }],
    participant: [],
  });
  const fields = { name: 'Jazz', startsAt: '2099-01-31T21:00', venue: 'Sala', capacity: '50', price: '10' };

  const response = await server.inject({
    method: 'POST',
    url: '/organizer/events',
    cookies: { catraca_session: token },
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams(fields).toString(),
  });

  expect(response.statusCode).toBe(422);
  expect(response.body).toContain('A data de início precisa estar no futuro.');
  expect(response.body).toContain('value="Jazz"');
});
