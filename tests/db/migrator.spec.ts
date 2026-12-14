import { randomUUID } from 'node:crypto';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { Migrator } from '@/out/postgres/migrator.js';
import { createTestPool, queryOnce } from '../_shared/database.js';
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

function query(sql: string): Promise<unknown[]> {
  return queryOnce(sql, database);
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

  test('recusa a que foi aplicada e depois editada, sem aplicar nada; restaurada, segue', async () => {
    const first = join(directory, '20260101000000_first.sql');
    await writeFile(first, 'create table first (x int)');
    await migrate();
    await writeFile(first, 'create table first (x int, y int)');
    await writeFile(join(directory, '20260102000000_second.sql'), 'create table second (x int)');

    await expect(migrate()).rejects.toThrow(/20260101000000_first\.sql.*mudou depois de aplicada/s);
    expect(await query("select to_regclass('second') as second")).toEqual([{ second: null }]);

    await writeFile(first, 'create table first (x int)');

    expect(await migrate()).toEqual(['20260102000000_second.sql']);
  });

  test.each([
    ['apagada', (file: string) => rm(file)],
    ['renomeada', (file: string) => rename(file, file.replace('first', 'renamed'))],
  ])('recusa a que foi aplicada e depois %s, sem aplicar nada', async (_case, change) => {
    await writeFile(join(directory, '20260101000000_first.sql'), 'create table first (x int)');
    await migrate();
    await change(join(directory, '20260101000000_first.sql'));

    await expect(migrate()).rejects.toThrow(/20260101000000_first\.sql.*não existe mais/s);
    expect(await query('select name from schema_migrations')).toEqual([{ name: '20260101000000_first.sql' }]);
  });

  test('a aplicada antes de existir o hash ganha o do arquivo atual, e a partir daí é conferida', async () => {
    const first = join(directory, '20260101000000_first.sql');
    await writeFile(first, 'create table first (x int)');
    await query('create table schema_migrations (name text primary key, applied_at timestamptz not null default now())');
    await query("insert into schema_migrations (name) values ('20260101000000_first.sql')");

    expect(await migrate()).toEqual([]);

    await writeFile(first, 'create table first (x int, y int)');
    await expect(migrate()).rejects.toThrow('mudou depois de aplicada');
  });

  test.each(['errado.sql', '20260102000000_second.sql.bak'])(
    'recusa o arquivo %s, fora do padrão de nome, sem aplicar nada',
    async (name) => {
      await writeFile(join(directory, '20260101000000_first.sql'), 'create table first (x int)');
      await writeFile(join(directory, name), 'create table second (x int)');

      await expect(migrate()).rejects.toThrow(name);
      await expect(migrate()).rejects.toThrow('AAAAMMDDhhmmss_<nome>.sql');
      expect(await query("select to_regclass('first') as first")).toEqual([{ first: null }]);
    },
  );

  test('ignora arquivo oculto, como o .DS_Store', async () => {
    await writeFile(join(directory, '.DS_Store'), 'x');
    await writeFile(join(directory, '20260101000000_first.sql'), 'create table first (x int)');

    expect(await migrate()).toEqual(['20260101000000_first.sql']);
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

  const ownTransaction = /20260101000000_first\.sql não pode ter begin, commit nem rollback.*npm run down -- --wipe-data/s;

  test.each([
    ['commit', 'create table first (x int); commit;'],
    ['begin e commit', 'begin; create table first (x int); commit;'],
    ['commit, e abre outra', 'create table first (x int); commit; begin; create table other (x int);'],
    ['rollback', 'create table first (x int); rollback;'],
  ])('recusa a que encerra a própria transação com %s, sem registrar nem seguir', async (_case, sql) => {
    await writeFile(join(directory, '20260101000000_first.sql'), sql);
    await writeFile(join(directory, '20260102000000_second.sql'), 'create table second (x int)');

    await expect(migrate()).rejects.toThrow(ownTransaction);
    expect(await query('select name from schema_migrations')).toEqual([]);
    expect(await query("select to_regclass('second') as second")).toEqual([{ second: null }]);
  });

  test('a que confirma a própria transação e depois falha: a mesma mensagem, com o erro do banco', async () => {
    await writeFile(
      join(directory, '20260101000000_first.sql'),
      'create table first (x int); commit; insert into missing values (1);',
    );

    const failure = migrate();

    await expect(failure).rejects.toThrow(ownTransaction);
    await expect(failure).rejects.toMatchObject({ cause: { message: 'relation "missing" does not exist' } });
    expect(await query('select name from schema_migrations')).toEqual([]);
  });

  test.each([
    ['um begin sozinho', 'begin; create table first (x int);'],
    ['um savepoint desfeito', 'create table first (x int); savepoint s; drop table first; rollback to savepoint s;'],
  ])('aceita %s, que não encerra a transação', async (_case, sql) => {
    await writeFile(join(directory, '20260101000000_first.sql'), sql);

    expect(await migrate()).toEqual(['20260101000000_first.sql']);
    expect(await query("select to_regclass('first') is not null as created")).toEqual([{ created: true }]);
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
