import { describe, expect, test } from 'vitest';
import { CheckHealthUseCase } from '@/app/health/check-health.usecase.js';
import { DatabaseHealthInMemoryGateway } from '../../../tests/_shared/fakes/health/database-health.in-memory.js';

describe('CheckHealthUseCase', () => {
  test('com o banco respondendo, o produto está saudável', async () => {
    const useCase = new CheckHealthUseCase(new DatabaseHealthInMemoryGateway({ responding: true }));

    expect(await useCase.execute()).toEqual({ healthy: true });
  });

  test('sem o banco, o produto não está saudável e diz por quê', async () => {
    const useCase = new CheckHealthUseCase(
      new DatabaseHealthInMemoryGateway({ responding: false, reason: 'connection refused' }),
    );

    expect(await useCase.execute()).toEqual({ healthy: false, reason: 'connection refused' });
  });
});
