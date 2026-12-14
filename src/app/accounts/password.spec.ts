import { expect, test } from 'vitest';
import { hashPassword, matchesPassword } from '@/app/accounts/password.js';

test('a senha certa confere; outra, não', async () => {
  const hash = await hashPassword('segredo-123');

  expect(await matchesPassword('segredo-123', hash)).toBe(true);
  expect(await matchesPassword('segredo-124', hash)).toBe(false);
  expect(await matchesPassword('', hash)).toBe(false);
});

test('o hash traz os parâmetros e um sal por conta, e não a senha', async () => {
  const [first, second] = await Promise.all([hashPassword('segredo-123'), hashPassword('segredo-123')]);

  expect(first).toMatch(/^scrypt\$16384\$8\$5\$[\w-]{22}\$[\w-]{43}$/);
  expect(first).not.toBe(second);
});

test('a conferência usa os parâmetros gravados, e não os atuais', async () => {
  // scrypt of "segredo-123" with N=1024, r=8, p=1 and the salt "0123456789abcdef", from node:crypto.
  const hash = 'scrypt$1024$8$1$MDEyMzQ1Njc4OWFiY2RlZg$aRyJcV0VkKNzbB13aDZw9kR4Mjd7_7V-dqYXVvPSVgA';

  expect(await matchesPassword('segredo-123', hash)).toBe(true);
});
