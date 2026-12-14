import { expect, test } from 'vitest';
import { LogOutUseCase } from '@/app/accounts/log-out.usecase.js';
import { openSession } from '@/app/accounts/session.js';
import { SessionInMemoryRepository } from '../../../tests/_shared/fakes/accounts/session.in-memory.js';

test('apaga a sessão do token, e só ela', async () => {
  const sessions = new SessionInMemoryRepository();
  const ended = openSession('usr_1', new Date());
  const ofAnotherBrowser = openSession('usr_1', new Date());
  await sessions.save(ended.session);
  await sessions.save(ofAnotherBrowser.session);
  const logOut = new LogOutUseCase(sessions);

  await logOut.execute({ token: ended.token });
  await logOut.execute({ token: 'inventado' });

  expect(sessions.saved).toEqual([ofAnotherBrowser.session]);
});
