import type { DatabaseHealth, DatabaseHealthGateway } from '@/app/health/database-health.gateway.js';
import type { Db } from '@/out/postgres/transaction-context.js';

export class DatabaseHealthPgGateway implements DatabaseHealthGateway {
  constructor(private readonly db: Db) {}

  async check(): Promise<DatabaseHealth> {
    try {
      await this.db.query('select 1');
      return { responding: true };
    } catch (error) {
      return { responding: false, reason: error instanceof Error ? error.message : String(error) };
    }
  }
}
