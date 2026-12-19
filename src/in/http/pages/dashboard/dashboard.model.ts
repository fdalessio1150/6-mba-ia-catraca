import type { Dashboard } from '@/app/dashboard/dashboard.js';
import { formatMoney, formatWholeNumber } from '@/in/http/pages/format.js';

/** The numbers with the names and in the order of R12. */
export function dashboardView(dashboard: Dashboard): readonly Readonly<{ label: string; value: string }>[] {
  return [
    { label: 'Confirmados', value: formatWholeNumber(dashboard.confirmed) },
    { label: 'Pendentes', value: formatWholeNumber(dashboard.pending) },
    { label: 'Check-ins', value: formatWholeNumber(dashboard.checkedIn) },
    { label: 'Vagas disponíveis', value: formatWholeNumber(dashboard.availableSeats) },
    { label: 'Receita', value: formatMoney(dashboard.revenueCents) },
    { label: 'Estornados', value: formatWholeNumber(dashboard.refunded) },
  ];
}
