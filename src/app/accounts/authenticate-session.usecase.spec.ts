import { expect, test } from 'vitest';
import { AuthenticateSessionUseCase } from '@/app/accounts/authenticate-session.usecase.js';
import { openSession } from '@/app/accounts/session.js';
import { SessionInMemoryRepository } from '../../../tests/_shared/fakes/accounts/session.in-memory.js';

test('o token de uma sessão gravada diz quem é; outro não diz nada', async () => {
  const ana = { id: 'usr_1', role: 'participant', name: 'Ana' } as const;
  const sessions = new SessionInMemoryRepository([ana]);
  const { token, session } = openSession(ana.id, new Date());
  await sessions.save(session);
  const authenticate = new AuthenticateSessionUseCase(sessions);

  expect(await authenticate.execute({ token })).toEqual({ user: ana });
  expect(await authenticate.execute({ token: 'inventado' })).toEqual({ user: undefined });
});
