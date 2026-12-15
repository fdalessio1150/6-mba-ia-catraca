import { describe, expect, test } from 'vitest';
import { availableSeats } from '@/app/sales/ticket.js';

describe('availableSeats (R05)', () => {
  test.each([
    [50, 0, 50],
    [50, 12, 38],
    [5, 5, 0],
  ])('lotação %i com %i ocupadas: sobram %i', (capacity, occupied, expected) => {
    expect(availableSeats(capacity, occupied)).toBe(expected);
  });

  test('ocupadas acima da lotação não dão número negativo', () => {
    expect(availableSeats(2, 3)).toBe(0);
  });
});
