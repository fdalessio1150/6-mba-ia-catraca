import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

export type MigratorConfig = Readonly<{ databaseUrl: string; directory: string }>;

/** AAAAMMDDhhmmss_<nome>.sql: the files are applied in name order, so the date must sort. */
export const migrationName =
  /^\d{4}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([01]\d|2[0-3])[0-5]\d[0-5]\d_[a-z0-9]+(_[a-z0-9]+)*\.sql$/;

type Migration = Readonly<{ name: string; sql: string; checksum: string }>;

/**
 * Applies every file not recorded in `schema_migrations`, in name order, even one older than the
 * last applied: a migration merged late from a parallel branch must not be skipped.
 * Applies nothing when the files no longer match what is recorded: the schema of this database would
 * differ from the one of a new database.
 */
export class Migrator {
  constructor(private readonly config: MigratorConfig) {}

  /** Returns the names of the migrations applied now. */
  async run(): Promise<readonly string[]> {
    // Own connection, without statement_timeout: a long migration must not be cut in the middle.
    const client = new pg.Client({ connectionString: this.config.databaseUrl });
    // A lost connection also fails the query under way, which names the file; without a listener, this
    // event would end the process first.
    client.on('error', () => {});
    await client.connect();
    try {
      const pending = await this.findPending(client, await this.readMigrations());
      for (const migration of pending) {
        await this.apply(client, migration);
      }
      return pending.map(({ name }) => name);
    } finally {
      await client.end();
    }
  }

  /** In name order. Hidden files, such as .DS_Store, are not migrations. */
  private async readMigrations(): Promise<readonly Migration[]> {
    const files = (await readdir(this.config.directory)).filter((file) => !file.startsWith('.')).sort();
    const misnamed = files.filter((file) => !migrationName.test(file));
    if (misnamed.length > 0) {
      throw new Error(
        `Nome de migração fora do padrão AAAAMMDDhhmmss_<nome>.sql, com <nome> em minúsculas, números e "_": ${misnamed.join(', ')}. Nenhuma migração foi aplicada.`,
      );
    }
    return Promise.all(
      files.map(async (name) => {
        const sql = await readFile(join(this.config.directory, name), 'utf8');
        return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
      }),
    );
  }

  private async findPending(client: pg.Client, migrations: readonly Migration[]): Promise<readonly Migration[]> {
    await client.query(
      'create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now(), checksum text)',
    );
    // Databases created before the checksum existed.
    await client.query('alter table schema_migrations add column if not exists checksum text');
    const { rows } = await client.query<{ name: string; checksum: string | null }>(
      'select name, checksum from schema_migrations order by name',
    );

    const files = new Map(migrations.map((migration) => [migration.name, migration]));
    const problems = rows.flatMap(({ name, checksum }) => {
      const file = files.get(name);
      if (file === undefined) {
        return [`${name} não existe mais em db/migrations/`];
      }
      return checksum === null || checksum === file.checksum ? [] : [`${name} mudou depois de aplicada`];
    });
    if (problems.length > 0) {
      throw new Error(
        [
          'O banco já tem migrações que não batem com os arquivos:',
          ...problems.map((problem) => `  ${problem}`),
          'Nenhuma migração foi aplicada. Restaure o arquivo e faça a mudança em outra migração, ou apague os dados com "npm run down -- --wipe-data".',
        ].join('\n'),
      );
    }

    for (const { name } of rows.filter(({ checksum }) => checksum === null)) {
      await client.query('update schema_migrations set checksum = $2 where name = $1', [name, files.get(name)?.checksum]);
    }
    const applied = new Set(rows.map(({ name }) => name));
    return migrations.filter(({ name }) => !applied.has(name));
  }

  private async apply(client: pg.Client, { name, sql, checksum }: Migration): Promise<void> {
    await client.query('begin');
    const { rows } = await client.query<{ id: string }>('select pg_current_xact_id()::text as id');
    const transactionId = rows[0]?.id;
    try {
      await client.query(sql);
      // A commit or rollback in the file ends the transaction without an error, and what follows it
      // would no longer be undone.
      if ((await this.transactionStatus(client, transactionId)) === 'in progress') {
        await client.query('insert into schema_migrations (name, checksum) values ($1, $2)', [name, checksum]);
        await client.query('commit');
        return;
      }
    } catch (error) {
      if (await this.wasCommitted(client, transactionId)) {
        throw new Error(ownTransactionMessage(name), { cause: error });
      }
      throw new Error(`Migration ${name} failed`, { cause: error });
    }
    throw new Error(ownTransactionMessage(name));
  }

  private async transactionStatus(client: pg.Client, transactionId: string | undefined): Promise<string | undefined> {
    const { rows } = await client.query<{ status: string }>('select pg_xact_status($1::xid8) as status', [
      transactionId,
    ]);
    return rows[0]?.status;
  }

  /** After an error. Without an answer, as on a lost connection, the original error is the one to show. */
  private async wasCommitted(client: pg.Client, transactionId: string | undefined): Promise<boolean> {
    try {
      // A transaction that failed answers no query.
      await client.query('rollback');
      return (await this.transactionStatus(client, transactionId)) === 'committed';
    } catch {
      return false;
    }
  }
}

function ownTransactionMessage(name: string): string {
  return `${name} não pode ter begin, commit nem rollback: cada migração já roda numa transação. Parte dela pode ter ficado no banco. Corrija o arquivo e apague os dados com "npm run down -- --wipe-data".`;
}
