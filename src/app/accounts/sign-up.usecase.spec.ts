import { expect, test } from 'vitest';
import { EmailTakenError } from '@/app/accounts/errors.js';
import { matchesPassword } from '@/app/accounts/password.js';
import { hashToken } from '@/app/accounts/session.js';
import { SignUpUseCase } from '@/app/accounts/sign-up.usecase.js';
import { AccountInMemoryRepository } from '../../../tests/_shared/fakes/accounts/account.in-memory.js';
import { SessionInMemoryRepository } from '../../../tests/_shared/fakes/accounts/session.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

test('grava a conta de participante e a sessão dela, e devolve o token', async () => {
  const accounts = new AccountInMemoryRepository();
  const sessions = new SessionInMemoryRepository();
  const signUp = new SignUpUseCase(accounts, sessions, new InMemoryUnitOfWork());

  const { token, expiresAt } = await signUp.execute({ name: 'Ana', email: 'ana@example.com', password: 'segredo-123' });

  expect(accounts.saved).toMatchObject([{ role: 'participant', name: 'Ana', email: 'ana@example.com' }]);
  const account = accounts.saved[0];
  expect(await matchesPassword('segredo-123', account?.passwordHash ?? '')).toBe(true);
  expect(sessions.saved).toEqual([{ tokenHash: hashToken(token), accountId: account?.id, expiresAt }]);
});

test('e-mail de outra conta: recusa, sem abrir sessão', async () => {
  const sessions = new SessionInMemoryRepository();
  const signUp = new SignUpUseCase(new AccountInMemoryRepository(), sessions, new InMemoryUnitOfWork());
  const input = { name: 'Ana', email: 'ana@example.com', password: 'segredo-123' };
  await signUp.execute(input);

  await expect(signUp.execute({ ...input, name: 'Outra' })).rejects.toThrow(EmailTakenError);

  expect(sessions.saved).toHaveLength(1);
});
