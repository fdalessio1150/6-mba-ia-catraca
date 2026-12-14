import { describe, expect, test } from 'vitest';
import { Db } from '@/out/postgres/transaction-context.js';

function dbRecording(sent: string[]): Db {
  const pool = {
    query: async (sql: string) => {
      sent.push(sql);
      return { rows: [] };
    },
  };
  return new Db(pool as unknown as ConstructorParameters<typeof Db>[0]);
}

describe('Db.query', () => {
  test('manda a consulta ao pool', async () => {
    const sent: string[] = [];

    await dbRecording(sent).query('select 1');

    expect(sent).toEqual(['select 1']);
  });

  test.each(['select id from events where id = $1 FOR UPDATE', 'select id from charges for\n  update skip locked'])(
    'recusa trava fora de transação: %s',
    async (sql) => {
      const sent: string[] = [];

      await expect(dbRecording(sent).query(sql)).rejects.toThrow('FOR UPDATE');
      expect(sent).toEqual([]);
    },
  );
});

test('a conexão em que nem o rollback funciona é fechada, em vez de voltar ao pool', async () => {
  const releases: unknown[] = [];
  const client = {
    on: () => {},
    off: () => {},
    query: async (sql: string) => {
      if (sql === 'rollback') {
        throw new Error('no rollback');
      }
      return { rows: [] };
    },
    release: (destroy: unknown) => releases.push(destroy),
  };
  const db = new Db({ connect: async () => client } as unknown as ConstructorParameters<typeof Db>[0]);

  await expect(db.transaction(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
  await db.transaction(() => Promise.resolve());

  expect(releases).toEqual([true, false]);
});
