import { expect, test } from 'vitest';
import { hashToken, openSession } from '@/app/accounts/session.js';

test('a sessão vale 7 dias a partir de agora, e guarda só o hash do token', () => {
  const { token, session } = openSession('usr_1', new Date('2026-12-14T10:00:00Z'));

  expect(token).toMatch(/^[\w-]{43}$/);
  expect(session).toEqual({
    tokenHash: hashToken(token),
    accountId: 'usr_1',
    expiresAt: new Date('2026-12-21T10:00:00Z'),
  });
  expect(session.tokenHash).not.toContain(token);
  expect(openSession('usr_1', new Date()).token).not.toBe(token);
});

test('o hash do token é o SHA-256', () => {
  expect(hashToken('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
