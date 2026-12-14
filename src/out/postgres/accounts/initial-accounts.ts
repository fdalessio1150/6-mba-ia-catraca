import { createOrganizer, createParticipant } from '@/app/accounts/account.js';
import { hashPassword } from '@/app/accounts/password.js';
import { AccountPgRepository } from '@/out/postgres/accounts/account.pg.js';
import type { Db } from '@/out/postgres/transaction-context.js';

/** Also in the README ("Credenciais"), for whoever evaluates the product. No other password goes into a file. */
const initialAccounts = [
  {
    create: createOrganizer,
    name: 'Organizador A',
    email: 'organizador.a@catraca.test',
    password: 'organizador-a-123',
  },
  {
    create: createOrganizer,
    name: 'Organizador B',
    email: 'organizador.b@catraca.test',
    password: 'organizador-b-123',
  },
  {
    create: createParticipant,
    name: 'Participante',
    email: 'participante@catraca.test',
    password: 'participante-123',
  },
];

/** The ones that already exist stay as they are. */
export async function loadInitialAccounts(db: Db): Promise<void> {
  const accounts = new AccountPgRepository(db);
  for (const { create, name, email, password } of initialAccounts) {
    if ((await accounts.findByEmail(email)) === undefined) {
      await accounts.save(create({ name, email, passwordHash: await hashPassword(password) }));
    }
  }
}
