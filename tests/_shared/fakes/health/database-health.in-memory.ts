import type { DatabaseHealth, DatabaseHealthGateway } from '@/app/health/database-health.gateway.js';

export class DatabaseHealthInMemoryGateway implements DatabaseHealthGateway {
  constructor(private readonly health: DatabaseHealth) {}

  async check(): Promise<DatabaseHealth> {
    return this.health;
  }
}
