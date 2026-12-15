import { beforeEach, expect, test } from 'vitest';
import { type Account, createOrganizer } from '@/app/accounts/account.js';
import { InvalidCredentialsError } from '@/app/accounts/errors.js';
import { LogInUseCase } from '@/app/accounts/log-in.usecase.js';
import { hashPassword } from '@/app/accounts/password.js';
import { hashToken, openSession } from '@/app/accounts/session.js';
import { AccountInMemoryRepository } from '../../../tests/_shared/fakes/accounts/account.in-memory.js';
import { SessionInMemoryRepository } from '../../../tests/_shared/fakes/accounts/session.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

let olga: Account;
let sessions: SessionInMemoryRepository;
let logIn: LogInUseCase;

beforeEach(async () => {
  const accounts = new AccountInMemoryRepository();
  olga = createOrganizer({
    name: 'Olga',
    email: 'olga@example.com',
    passwordHash: await hashPassword('segredo-456'),
  });
  await accounts.save(olga);
  sessions = new SessionInMemoryRepository();
  logIn = new LogInUseCase(accounts, sessions, new InMemoryUnitOfWork());
});

test('e-mail e senha certos: grava a sessão da conta e devolve o token e o papel', async () => {
  const { token, expiresAt, role } = await logIn.execute({
    email: olga.email,
    password: 'segredo-456',
    previousToken: '',
  });

  expect(role).toBe('organizer');
  expect(sessions.saved).toEqual([{ tokenHash: hashToken(token), accountId: olga.id, expiresAt }]);
});

test.each([
  ['senha errada', 'olga@example.com', 'segredo-457'],
  ['senha vazia', 'olga@example.com', ''],
  ['e-mail sem conta', 'outra@example.com', 'segredo-456'],
])('%s: recusa, sem abrir sessão nem encerrar a anterior', async (_case, email, password) => {
  const previous = openSession(olga.id, new Date());
  await sessions.save(previous.session);

  const refused = logIn.execute({ email, password, previousToken: previous.token });
  await expect(refused).rejects.toThrow(InvalidCredentialsError);

  expect(sessions.saved).toEqual([previous.session]);
});

test('a sessão nova substitui a anterior deste navegador, mesmo de outra conta', async () => {
  const previous = openSession('usr_2', new Date());
  await sessions.save(previous.session);

  const { token } = await logIn.execute({
    email: olga.email,
    password: 'segredo-456',
    previousToken: previous.token,
  });

  expect(sessions.saved).toMatchObject([{ tokenHash: hashToken(token), accountId: olga.id }]);
});

test('apaga as sessões vencidas da conta, e só elas', async () => {
  const past = new Date(Date.now() - 1000);
  const future = new Date(Date.now() + 60_000);
  const valid = { tokenHash: 'valida', accountId: olga.id, expiresAt: future };
  const ofAnother = { tokenHash: 'de-outra', accountId: 'usr_2', expiresAt: past };
  await sessions.save({ tokenHash: 'vencida', accountId: olga.id, expiresAt: past });
  await sessions.save(valid);
  await sessions.save(ofAnother);

  const { token } = await logIn.execute({ email: olga.email, password: 'segredo-456', previousToken: '' });

  expect(sessions.saved).toEqual([valid, ofAnother, expect.objectContaining({ tokenHash: hashToken(token) })]);
});

test("repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação", async () => {
  const accounts = new AccountInMemoryRepository();
  await accounts.save(olga);
  const unitOfWork = new InMemoryUnitOfWork();
  const signal = new AbortController().signal;

  await new LogInUseCase(accounts, sessions, unitOfWork).execute({
    email: olga.email,
    password: "segredo-456",
    previousToken: "",
    signal,
  });

  expect(unitOfWork.signals).toEqual([signal]);
});
