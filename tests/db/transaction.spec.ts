import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { SignUpUseCase } from '@/app/accounts/sign-up.usecase.js';
import { AccountPgRepository } from '@/out/postgres/accounts/account.pg.js';
import { Db } from '@/out/postgres/transaction-context.js';
import { PgUnitOfWork } from '@/out/postgres/unit-of-work.pg.js';
import { newEmail } from '../_shared/accounts.js';
import { createTestPool } from '../_shared/database.js';

const pool = createTestPool();
const db = new Db(pool);
const table = `transaction_probe_${randomUUID().replaceAll('-', '')}`;

beforeAll(async () => {
  await pool.query(`create table ${table} (x int primary key)`);
});

afterEach(async () => {
  await pool.query(`delete from ${table}`);
});

afterAll(async () => {
  await pool.query(`drop table ${table}`);
});

const insert = (x: number) => db.query(`insert into ${table} (x) values ($1)`, [x]);

async function backend(): Promise<number | undefined> {
  return (await db.query<{ pid: number }>('select pg_backend_pid() as pid')).rows[0]?.pid;
}

/** What another connection sees. */
async function committed(): Promise<number[]> {
  return (await pool.query<{ x: number }>(`select x from ${table} order by x`)).rows.map(({ x }) => x);
}

describe('Db.transaction', () => {
  test('confirma tudo no fim e devolve o resultado; antes disso, ninguém mais vê', async () => {
    const result = await db.transaction(async () => {
      await insert(1);
      await insert(2);
      expect(await committed()).toEqual([]);
      return 'done';
    });

    expect(result).toBe('done');
    expect(await committed()).toEqual([1, 2]);
  });

  test('algo falha: desfaz tudo, repassa o erro, e a conexão volta limpa', async () => {
    const failure = new Error('boom');

    await expect(
      db.transaction(async () => {
        await insert(1);
        throw failure;
      }),
    ).rejects.toBe(failure);

    expect(await committed()).toEqual([]);
    await db.transaction(() => insert(2));
    expect(await committed()).toEqual([2]);
  });

  test('erro do banco engolido dentro dela: nada foi gravado, e ela não finge que confirmou', async () => {
    const transaction = db.transaction(async () => {
      await insert(1);
      await insert(1).catch(() => {});
    });

    await expect(transaction).rejects.toThrow('rolled back');
    expect(await committed()).toEqual([]);
  });

  test('duas simultâneas não trocam de conexão', async () => {
    let arrived = 0;
    let open: () => void;
    const bothStarted = new Promise<void>((resolve) => {
      open = resolve;
    });
    const transaction = (x: number, fails: boolean) =>
      db.transaction(async () => {
        const before = await backend();
        await insert(x);
        arrived += 1;
        if (arrived === 2) {
          open();
        }
        await bothStarted;
        expect(await backend()).toBe(before);
        if (fails) {
          throw new Error('boom');
        }
        return before;
      });

    const [first, second] = await Promise.allSettled([transaction(1, false), transaction(2, true)]);

    expect(first.status).toBe('fulfilled');
    expect(second).toMatchObject({ status: 'rejected', reason: { message: 'boom' } });
    expect(await committed()).toEqual([1]);
  });

  test('FOR UPDATE vale dentro dela', async () => {
    await insert(1);

    const { rows } = await db.transaction(() => db.query(`select x from ${table} where x = 1 for update`));

    expect(rows).toEqual([{ x: 1 }]);
  });

  test('uma dentro de outra é erro', async () => {
    await expect(db.transaction(() => db.transaction(() => insert(1)))).rejects.toThrow('already open');
    expect(await committed()).toEqual([]);
  });

  test('o banco derruba a conexão entre duas consultas: a transação falha, e o processo segue', async () => {
    const transaction = db.transaction(async () => {
      await insert(1);
      const pid = await backend();
      await pool.query('select pg_terminate_backend($1, 5000)', [pid]);
      // The error arrives while no query is running.
      await new Promise((resolve) => setTimeout(resolve, 100));
      await insert(2);
    });

    await expect(transaction).rejects.toThrow();
    expect(await committed()).toEqual([]);
    await db.transaction(() => insert(3));
    expect(await committed()).toEqual([3]);
  });
});

test('cadastro em que a sessão falha não deixa a conta gravada', async () => {
  const email = newEmail();
  const signUp = new SignUpUseCase(
    new AccountPgRepository(db),
    {
      save: () => Promise.reject(new Error('boom')),
      delete: () => Promise.resolve(),
      deleteExpired: () => Promise.resolve(),
      findUser: () => Promise.resolve(undefined),
    },
    new PgUnitOfWork(db),
  );

  const input = { name: 'Ana', email, password: 'segredo-123', previousToken: '' };
  await expect(signUp.execute(input)).rejects.toThrow('boom');

  expect((await pool.query('select id from accounts where email = $1', [email])).rows).toEqual([]);
});
