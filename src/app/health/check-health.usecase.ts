import type { CheckHealthOutput } from '@/app/health/check-health.dto.js';
import type { DatabaseHealthGateway } from '@/app/health/database-health.gateway.js';

export class CheckHealthUseCase {
  constructor(private readonly databaseHealth: DatabaseHealthGateway) {}

  async execute(): Promise<CheckHealthOutput> {
    const database = await this.databaseHealth.check();
    return database.responding ? { healthy: true } : { healthy: false, reason: database.reason };
  }
}
