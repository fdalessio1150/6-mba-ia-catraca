import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

export type MigratorConfig = Readonly<{ databaseUrl: string; directory: string }>;

/**
 * Applies every file not recorded in `schema_migrations`, in name order, even one older than the
 * last applied: a migration merged late from a parallel branch must not be skipped.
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
      const pending = await this.findPending(client);
      for (const name of pending) {
        await this.apply(client, name);
      }
      return pending;
    } finally {
      await client.end();
    }
  }

  private async findPending(client: pg.Client): Promise<readonly string[]> {
    await client.query(
      'create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())',
    );
    const { rows } = await client.query<{ name: string }>('select name from schema_migrations');
    const applied = new Set(rows.map((row) => row.name));
    const files = await readdir(this.config.directory);
    return files.filter((file) => file.endsWith('.sql') && !applied.has(file)).sort();
  }

  private async apply(client: pg.Client, name: string): Promise<void> {
    const sql = await readFile(join(this.config.directory, name), 'utf8');
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('insert into schema_migrations (name) values ($1)', [name]);
      await client.query('commit');
    } catch (error) {
      // No rollback: `run` stops here and closes the connection, which undoes the transaction. On a lost
      // connection, the rollback would fail too and hide this error.
      throw new Error(`Migration ${name} failed`, { cause: error });
    }
  }
}
