import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { Migrator } from '@/out/postgres/migrator.js';
import { createTestPool } from '../_shared/database.js';
import { databaseUrl } from '../_shared/stack.js';

const server = createTestPool();

// Each test has its own database and its own folder of migrations.
let database: string;
let directory: string;

beforeEach(async () => {
  database = `migrator_${randomUUID().replaceAll('-', '')}`;
  directory = await mkdtemp(join(tmpdir(), 'catraca-migrations-'));
  await server.query(`create database ${database}`);
});

afterEach(async () => {
  await server.query(`drop database if exists ${database} with (force)`);
  await rm(directory, { recursive: true });
});

function migrate(from = directory): Promise<readonly string[]> {
  return new Migrator({ databaseUrl: databaseUrl(database), directory: from }).run();
}

async function query(sql: string): Promise<unknown[]> {
  const client = new pg.Client({ connectionString: databaseUrl(database) });
  await client.connect();
  try {
    const { rows } = await client.query<Record<string, unknown>>({ text: sql });
    return rows;
  } finally {
    await client.end();
  }
}

describe('Migrator', () => {
  test('aplica em ordem de nome e registra o que aplicou', async () => {
    // Written out of order; the second only works after the first.
    await writeFile(join(directory, '20260102000000_second.sql'), 'insert into steps (name) values (2)');
    await writeFile(
      join(directory, '20260101000000_first.sql'),
      'create table steps (position serial, name int); insert into steps (name) values (1)',
    );

    expect(await migrate()).toEqual(['20260101000000_first.sql', '20260102000000_second.sql']);
    expect(await query('select name from steps order by position')).toEqual([{ name: 1 }, { name: 2 }]);
    expect(await query('select name from schema_migrations order by name')).toEqual([
      { name: '20260101000000_first.sql' },
      { name: '20260102000000_second.sql' },
    ]);
  });

  test('de novo, não aplica nada', async () => {
    await writeFile(join(directory, '20260101000000_first.sql'), 'create table steps (name int)');
    await migrate();

    expect(await migrate()).toEqual([]);
  });

  test('aplica um arquivo mais antigo que o último aplicado', async () => {
    await writeFile(join(directory, '20260102000000_second.sql'), 'create table second (x int)');
    await migrate();
    await writeFile(join(directory, '20260101000000_first.sql'), 'create table first (x int)');

    expect(await migrate()).toEqual(['20260101000000_first.sql']);
    expect(await query("select to_regclass('first') is not null as created")).toEqual([{ created: true }]);
  });

  test('a que falha é desfeita por inteiro, e a execução para nela; corrigida, o resto é aplicado', async () => {
    await writeFile(join(directory, '20260101000000_first.sql'), 'create table first (x int)');
    await writeFile(
      join(directory, '20260102000000_broken.sql'),
      'create table broken (x int); insert into missing values (1)',
    );
    await writeFile(join(directory, '20260103000000_third.sql'), 'create table third (x int)');

    const failure = migrate();

    await expect(failure).rejects.toThrow('20260102000000_broken.sql');
    await expect(failure).rejects.toMatchObject({ cause: { message: 'relation "missing" does not exist' } });
    expect(await query('select name from schema_migrations')).toEqual([{ name: '20260101000000_first.sql' }]);
    expect(await query("select to_regclass('broken') as broken, to_regclass('third') as third")).toEqual([
      { broken: null, third: null },
    ]);

    await writeFile(join(directory, '20260102000000_broken.sql'), 'create table broken (x int)');

    expect(await migrate()).toEqual(['20260102000000_broken.sql', '20260103000000_third.sql']);
  });

  test('a migração e o registro dela valem juntos: sem o registro, a mudança é desfeita', async () => {
    // Runs without error, but leaves nowhere to record it.
    await writeFile(
      join(directory, '20260101000000_first.sql'),
      'create table first (x int); drop table schema_migrations',
    );

    await expect(migrate()).rejects.toThrow('20260101000000_first.sql');
    expect(await query("select to_regclass('first') as first")).toEqual([{ first: null }]);
  });

  test('o banco cai no meio: o erro ainda cita o arquivo e o motivo', async () => {
    await writeFile(join(directory, '20260101000000_first.sql'), 'select pg_terminate_backend(pg_backend_pid())');

    const failure = migrate();

    await expect(failure).rejects.toThrow('20260101000000_first.sql');
    await expect(failure).rejects.toMatchObject({
      cause: { message: 'terminating connection due to administrator command' },
    });
  });

  test('as migrações do projeto valem num banco vazio, e o fuso é o de Brasília', async () => {
    const applied = await migrate(fileURLToPath(new URL('../../db/migrations', import.meta.url)));

    expect(applied.length).toBeGreaterThan(0);
    expect(await query('show timezone')).toEqual([{ TimeZone: 'America/Sao_Paulo' }]);
  });
});
