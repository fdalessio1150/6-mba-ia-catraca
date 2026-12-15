import { describe, expect, test } from 'vitest';
import { ContentionError } from '@/app/shared/errors.js';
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

function pgError(code: string): Error {
  return Object.assign(new Error('do banco'), { code });
}

describe('disputa pela trava (arquitetura, A22)', () => {
  test.each(['55P03', '40P01'])('o código %s do PostgreSQL vira ContentionError, fora de transação', async (code) => {
    const db = new Db({ query: () => Promise.reject(pgError(code)) } as unknown as ConstructorParameters<typeof Db>[0]);

    await expect(db.query('select 1')).rejects.toBeInstanceOf(ContentionError);
  });

  test('o erro do banco fica como causa, para o log dizer qual foi', async () => {
    const original = pgError('55P03');
    const db = new Db({ query: () => Promise.reject(original) } as unknown as ConstructorParameters<typeof Db>[0]);

    await expect(db.query('select 1')).rejects.toMatchObject({ cause: original });
  });

  test('dentro de uma transação, também, e ela é desfeita', async () => {
    const sent: string[] = [];
    const client = {
      on: () => {},
      off: () => {},
      query: async (sql: string) => {
        sent.push(sql);
        if (sql.startsWith('select')) {
          throw pgError('55P03');
        }
        return { rows: [] };
      },
      release: () => {},
    };
    const db = new Db({ connect: async () => client } as unknown as ConstructorParameters<typeof Db>[0]);

    await expect(db.transaction(() => db.query('select 1 for update'))).rejects.toBeInstanceOf(ContentionError);

    expect(sent).toEqual(['begin', 'select 1 for update', 'rollback']);
  });

  test.each([pgError('23505'), new Error('sem código')])('outro erro segue como veio: %o', async (error) => {
    const db = new Db({ query: () => Promise.reject(error) } as unknown as ConstructorParameters<typeof Db>[0]);

    await expect(db.query('select 1')).rejects.toBe(error);
  });
});

describe('Db.transaction com o sinal do pedido (spec da F04, "Prazo do pedido")', () => {
  function recordingDb(sent: string[]): Db {
    const client = {
      on: () => {},
      off: () => {},
      query: async (sql: string) => {
        sent.push(sql);
        return { rows: [], command: sql.toUpperCase() };
      },
      release: () => {},
    };
    return new Db({ connect: async () => client } as unknown as ConstructorParameters<typeof Db>[0]);
  }

  test('sinal já abortado ao fim do trabalho: desfaz, sem confirmar, e lança o motivo', async () => {
    const sent: string[] = [];
    const controller = new AbortController();
    const reason = new Error('prazo');

    const run = recordingDb(sent).transaction(async () => {
      controller.abort(reason);
    }, controller.signal);

    await expect(run).rejects.toBe(reason);
    expect(sent).toEqual(['begin', 'rollback']);
  });

  test('sinal que não foi abortado: confirma', async () => {
    const sent: string[] = [];

    await recordingDb(sent).transaction(() => Promise.resolve(), new AbortController().signal);

    expect(sent).toEqual(['begin', 'commit']);
  });
});
