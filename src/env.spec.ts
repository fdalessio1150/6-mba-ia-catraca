import { describe, expect, test } from 'vitest';
import { readEnv } from '@/env.js';

const valid = {
  PORT: '3000',
  HTTP_HANDLER_TIMEOUT_MS: '15000',
  PARTNER_API_KEY: 'chave-de-teste',
  PAYMENT_DELAY_FACTOR: '0.1',
  PAYMENT_WORKER_INTERVAL_MS: '500',
  DATABASE_URL: 'postgres://catraca:segredo@db:5432/catraca',
  DB_CONNECTION_TIMEOUT_MS: '5000',
  DB_LOCK_TIMEOUT_MS: '5000',
  DB_STATEMENT_TIMEOUT_MS: '10000',
  DB_IDLE_IN_TRANSACTION_TIMEOUT_MS: '10000',
};

describe('readEnv', () => {
  test('converte os números', () => {
    expect(readEnv(valid)).toMatchObject({ PORT: 3000, DB_LOCK_TIMEOUT_MS: 5000 });
  });

  test('o fator da demora do gateway é um número maior que zero', () => {
    expect(readEnv(valid).PAYMENT_DELAY_FACTOR).toBe(0.1);
    for (const factor of ['0', '-1', 'abc', '']) {
      expect(() => readEnv({ ...valid, PAYMENT_DELAY_FACTOR: factor })).toThrow('PAYMENT_DELAY_FACTOR');
    }
  });

  test('o intervalo do worker é um inteiro maior que zero', () => {
    expect(readEnv(valid).PAYMENT_WORKER_INTERVAL_MS).toBe(500);
    for (const interval of ['0', '-1', '0.5', 'abc', '']) {
      expect(() => readEnv({ ...valid, PAYMENT_WORKER_INTERVAL_MS: interval })).toThrow('PAYMENT_WORKER_INTERVAL_MS');
    }
  });

  test('variável ausente: o erro cita o nome', () => {
    expect(() => readEnv({ ...valid, DB_LOCK_TIMEOUT_MS: undefined })).toThrow('DB_LOCK_TIMEOUT_MS');
  });

  test('variável inválida: o erro cita o nome, nunca o valor', () => {
    const read = () => readEnv({ ...valid, PORT: 'abc', DATABASE_URL: 'segredo' });

    expect(read).toThrow('PORT, DATABASE_URL');
    expect(read).not.toThrow('segredo');
  });
});
