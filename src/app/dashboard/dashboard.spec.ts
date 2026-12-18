import { expect, test } from 'vitest';
import { dashboardOf } from '@/app/dashboard/dashboard.js';

const sales = {
  event: { capacity: 10, status: 'published' },
  occupied: 5,
  confirmed: 3,
  pending: 2,
  checkedIn: 1,
  revenueCents: 35_000,
  refunded: 0,
} as const;

test('publicado: as contagens como vieram, e as vagas são a lotação menos as ocupadas (R05, R12)', () => {
  expect(dashboardOf(sales)).toEqual({
    confirmed: 3,
    pending: 2,
    checkedIn: 1,
    availableSeats: 5,
    revenueCents: 35_000,
    refunded: 0,
  });
});

test.each(['draft', 'published'] as const)('%s sem vendas: tudo zero, e todas as vagas (RN-06)', (status) => {
  const none = { occupied: 0, confirmed: 0, pending: 0, checkedIn: 0, revenueCents: 0, refunded: 0 };

  expect(dashboardOf({ event: { capacity: 5, status }, ...none })).toEqual({
    confirmed: 0,
    pending: 0,
    checkedIn: 0,
    availableSeats: 5,
    revenueCents: 0,
    refunded: 0,
  });
});

test('cancelado: nenhuma vaga, mesmo sem ocupadas, e os estornados aparecem (R05, R11)', () => {
  const settled = { occupied: 0, confirmed: 0, pending: 0, checkedIn: 0, revenueCents: 0, refunded: 2 };

  expect(dashboardOf({ event: { capacity: 5, status: 'cancelled' }, ...settled })).toEqual({
    confirmed: 0,
    pending: 0,
    checkedIn: 0,
    availableSeats: 0,
    revenueCents: 0,
    refunded: 2,
  });
});
