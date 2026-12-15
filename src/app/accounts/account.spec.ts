import { describe, expect, test } from 'vitest';
import type { z } from 'zod';
import { accountName, createOrganizer, createParticipant, email, newPassword } from '@/app/accounts/account.js';

const accepts = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).success;

describe('nome', () => {
  test('perde os espaços das pontas', () => {
    expect(accountName.parse('  Ana Maria ')).toBe('Ana Maria');
  });

  test.each([
    ['um caractere', 'A', true],
    ['100 caracteres', 'a'.repeat(100), true],
    ['100 emojis, que são 200 unidades UTF-16', '😀'.repeat(100), true],
    ['acento e HTML', '<b>João</b>', true],
    ['101 caracteres', 'a'.repeat(101), false],
    ['101 emojis', '😀'.repeat(101), false],
    ['vazio', '', false],
    ['só espaços', '   ', false],
    ['caractere nulo', 'A\0na', false],
    ['quebra de linha', 'A\nna', false],
    ['ausente', undefined, false],
  ])('%s', (_case, value, valid) => {
    expect(accepts(accountName, value)).toBe(valid);
  });
});

describe('e-mail', () => {
  test('perde os espaços das pontas e vira minúsculas', () => {
    expect(email.parse(' Ana@Example.COM ')).toBe('ana@example.com');
  });

  const ofLength = (length: number) => `${'a'.repeat(60)}@${'b'.repeat(length - 61 - 4)}.com`;

  test.each([
    ['254 caracteres', ofLength(254), true],
    ['255 caracteres', ofLength(255), false],
    ['sem arroba', 'ana.example.com', false],
    ['caractere nulo', 'a\0na@example.com', false],
    ['vazio', '', false],
    ['ausente', undefined, false],
  ])('%s', (_case, value, valid) => {
    expect(accepts(email, value)).toBe(valid);
  });
});

describe('senha nova', () => {
  test('os espaços contam, inclusive os das pontas', () => {
    expect(newPassword.parse(' 123456 ')).toBe(' 123456 ');
  });

  test.each([
    ['8 caracteres', '12345678', true],
    ['sem máximo', 'a'.repeat(10_000), true],
    ['7 caracteres', '1234567', false],
    ['ausente', undefined, false],
  ])('%s', (_case, value, valid) => {
    expect(accepts(newPassword, value)).toBe(valid);
  });
});

test.each([
  ['participant', createParticipant],
  ['organizer', createOrganizer],
])('a conta criada é de %s, com um id novo a cada vez', (role, create) => {
  const data = { name: 'Ana', email: 'ana@example.com', passwordHash: 'hash' };

  const account = create(data);

  expect(account).toEqual({ ...data, id: expect.stringMatching(/^usr_[\w-]{16}$/) as string, role });
  expect(create(data).id).not.toBe(account.id);
});
