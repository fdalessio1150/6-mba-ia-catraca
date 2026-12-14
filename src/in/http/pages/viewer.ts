import type { Role } from '@/app/accounts/account.js';

/** Who the header of a page is for. `unknown` is a failure before the session was read. */
export type Viewer = Readonly<{ kind: 'unknown' } | { kind: 'visitor' } | { kind: 'user'; role: Role; name: string }>;
