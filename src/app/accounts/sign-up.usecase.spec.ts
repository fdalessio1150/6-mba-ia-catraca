import { expect, test } from 'vitest';
import { EmailTakenError } from '@/app/accounts/errors.js';
import { matchesPassword } from '@/app/accounts/password.js';
import { hashToken, openSession } from '@/app/accounts/session.js';
import { SignUpUseCase } from '@/app/accounts/sign-up.usecase.js';
import { AccountInMemoryRepository } from '../../../tests/_shared/fakes/accounts/account.in-memory.js';
import { SessionInMemoryRepository } from '../../../tests/_shared/fakes/accounts/session.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

test('grava a conta de participante e a sessão dela, e devolve o token', async () => {
  const accounts = new AccountInMemoryRepository();
  const sessions = new SessionInMemoryRepository();
  const signUp = new SignUpUseCase(accounts, sessions, new InMemoryUnitOfWork());

  const { token, expiresAt } = await signUp.execute({
    name: 'Ana',
    email: 'ana@example.com',
    password: 'segredo-123',
    previousToken: '',
  });

  expect(accounts.saved).toMatchObject([{ role: 'participant', name: 'Ana', email: 'ana@example.com' }]);
  const account = accounts.saved[0];
  expect(await matchesPassword('segredo-123', account?.passwordHash ?? '')).toBe(true);
  expect(sessions.saved).toEqual([{ tokenHash: hashToken(token), accountId: account?.id, expiresAt }]);
});

test('e-mail de outra conta: recusa, sem abrir sessão', async () => {
  const sessions = new SessionInMemoryRepository();
  const signUp = new SignUpUseCase(new AccountInMemoryRepository(), sessions, new InMemoryUnitOfWork());
  const input = { name: 'Ana', email: 'ana@example.com', password: 'segredo-123', previousToken: '' };
  await signUp.execute(input);

  await expect(signUp.execute({ ...input, name: 'Outra' })).rejects.toThrow(EmailTakenError);

  expect(sessions.saved).toHaveLength(1);
});

test('a sessão nova substitui a anterior deste navegador', async () => {
  const sessions = new SessionInMemoryRepository();
  const previous = openSession('usr_1', new Date());
  await sessions.save(previous.session);
  const signUp = new SignUpUseCase(new AccountInMemoryRepository(), sessions, new InMemoryUnitOfWork());

  const { token } = await signUp.execute({
    name: 'Ana',
    email: 'ana@example.com',
    password: 'segredo-123',
    previousToken: previous.token,
  });

  expect(sessions.saved).toMatchObject([{ tokenHash: hashToken(token) }]);
});

test("repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação", async () => {
  const unitOfWork = new InMemoryUnitOfWork();
  const signal = new AbortController().signal;

  await new SignUpUseCase(
    new AccountInMemoryRepository(),
    new SessionInMemoryRepository(),
    unitOfWork,
  ).execute({
    name: "Ana",
    email: "ana@example.com",
    password: "segredo-123",
    previousToken: "",
    signal,
  });

  expect(unitOfWork.signals).toEqual([signal]);
});
