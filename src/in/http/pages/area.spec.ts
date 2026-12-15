import type { FastifyReply, FastifyRequest } from 'fastify';
import { expect, onTestFinished, test } from 'vitest';
import { AuthenticateSessionUseCase } from '@/app/accounts/authenticate-session.usecase.js';
import { openSession, type SessionUser } from '@/app/accounts/session.js';
import { describeError } from '@/describe-error.js';
import { requireUser } from '@/in/http/pages/area.js';
import { registerPages } from '@/in/http/pages/pages.routes.js';
import { createServer } from '@/in/http/server.js';
import { SessionInMemoryRepository } from '../../../../tests/_shared/fakes/accounts/session.in-memory.js';

/** Opens, as the user, a route of each area that answers with what `requireUser` returns. */
async function openLoggedIn(user: SessionUser, path: string) {
  const sessions = new SessionInMemoryRepository([user]);
  const { token, session } = openSession(user.id, new Date());
  await sessions.save(session);
  const server = createServer({ handlerTimeoutMs: 1000 }, describeError, { apiKey: 'chave' });
  server.log.level = 'silent';
  onTestFinished(() => server.close());
  const handler = (request: FastifyRequest, reply: FastifyReply) => reply.send(requireUser(request));
  const probe = (url: string) => ({ method: 'GET', url, handler });
  registerPages(server, new AuthenticateSessionUseCase(sessions), {
    public: [probe('/public')],
    organizer: [probe('/probe')],
    participant: [probe('/mine')],
  });
  return server.inject({ url: path, cookies: { catraca_session: token } });
}

const olga = { id: 'usr_1', role: 'organizer', name: 'Olga' } as const;
const ana = { id: 'usr_2', role: 'participant', name: 'Ana' } as const;

test.each([
  [olga, '/organizer/probe'],
  [ana, '/mine'],
])('requireUser diz quem está logado, dentro da área: %o', async (user, path) => {
  const response = await openLoggedIn(user, path);

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(user);
});

test('fora de uma área, requireUser falha mesmo com alguém logado', async () => {
  const response = await openLoggedIn(olga, '/public');

  expect(response.statusCode).toBe(500);
});
