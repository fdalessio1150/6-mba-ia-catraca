import type { Role } from '@/app/accounts/account.js';

const defaultDestinations: Readonly<Record<Role, string>> = {
  organizer: '/organizer/events',
  participant: '/',
};

/** Where a log in or a sign up leads. */
export function defaultDestination(role: Role): string {
  return defaultDestinations[role];
}
