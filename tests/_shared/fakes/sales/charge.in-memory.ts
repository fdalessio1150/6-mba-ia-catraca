import type { Charge, ChargeRepository } from '@/app/sales/charge.repository.js';

export class ChargeInMemoryRepository implements ChargeRepository {
  readonly saved: Charge[] = [];

  async save(charge: Charge): Promise<void> {
    this.saved.push(charge);
  }
}
