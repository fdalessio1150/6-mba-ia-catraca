import { describe, expect, test } from 'vitest';
import { readEnv } from '@/env.js';

const valid = {
  INSTANCE: 'app1',
  PORT: '3000',
  HTTP_HANDLER_TIMEOUT_MS: '15000',
  DATABASE_URL: 'postgres://catraca:segredo@db:5432/catraca',
  DB_CONNECTION_TIMEOUT_MS: '5000',
  DB_LOCK_TIMEOUT_MS: '5000',
  DB_STATEMENT_TIMEOUT_MS: '10000',
  DB_IDLE_IN_TRANSACTION_TIMEOUT_MS: '10000',
};

describe('readEnv', () => {
  test('converte os números', () => {
    expect(readEnv(valid)).toMatchObject({ INSTANCE: 'app1', PORT: 3000, DB_LOCK_TIMEOUT_MS: 5000 });
  });

  test('variável ausente: o erro cita o nome', () => {
    expect(() => readEnv({ ...valid, INSTANCE: undefined })).toThrow('INSTANCE');
  });

  test('variável inválida: o erro cita o nome, nunca o valor', () => {
    const read = () => readEnv({ ...valid, PORT: 'abc', DATABASE_URL: 'segredo' });

    expect(read).toThrow('PORT, DATABASE_URL');
    expect(read).not.toThrow('segredo');
  });
});
