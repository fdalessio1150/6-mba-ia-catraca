import type { Dashboard } from '@/app/dashboard/dashboard.js';

export type GetDashboardInput = Readonly<{ eventId: string; organizerId: string }>;

export type GetDashboardOutput = Readonly<{ dashboard: Dashboard }>;
