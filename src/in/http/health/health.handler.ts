import type { FastifyReply, FastifyRequest } from 'fastify';
import type { CheckHealthUseCase } from '@/app/health/check-health.usecase.js';
import type { HealthResponse } from '@/in/http/health/health.model.js';

export class HealthHandler {
  constructor(private readonly checkHealth: CheckHealthUseCase) {}

  readonly handle = async (request: FastifyRequest, reply: FastifyReply): Promise<HealthResponse> => {
    const health = await this.checkHealth.execute();
    if (health.healthy) {
      return { status: 'ok' };
    }
    request.log.error({ reason: health.reason }, 'database unavailable');
    void reply.code(503);
    return { status: 'unavailable' };
  };
}
