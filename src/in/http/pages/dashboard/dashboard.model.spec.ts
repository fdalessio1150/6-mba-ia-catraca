import { expect, test } from 'vitest';
import { dashboardView } from '@/in/http/pages/dashboard/dashboard.model.js';

test('os seis números, com os nomes e na ordem de R12, formatados como no resto da tela (A1)', () => {
  expect(
    dashboardView({
      confirmed: 1000,
      pending: 2,
      checkedIn: 3,
      availableSeats: 1_000_000,
      revenueCents: 123_450,
      refunded: 4,
    }),
  ).toEqual([
    { label: 'Confirmados', value: '1.000' },
    { label: 'Pendentes', value: '2' },
    { label: 'Check-ins', value: '3' },
    { label: 'Vagas disponíveis', value: '1.000.000' },
    { label: 'Receita', value: 'R$ 1.234,50' },
    { label: 'Estornados', value: '4' },
  ]);
});
