import { describe, expect, test } from 'vitest';
import { describeError } from '@/describe-error.js';

class ProbeError extends Error {}

describe('describeError', () => {
  test('leva só tipo, mensagem, código e pilha', () => {
    const error = Object.assign(new ProbeError('duplicate key'), {
      code: '23505',
      detail: 'Key (email)=(ana@example.com) already exists.',
      client: { secretKey: 123, connectionParameters: { user: 'catraca' } },
    });

    expect(describeError(error)).toEqual({
      type: 'ProbeError',
      message: 'duplicate key',
      code: '23505',
      stack: error.stack,
    });
  });

  test('o erro que o causou sai reduzido do mesmo jeito', () => {
    const cause = Object.assign(new Error('insert failed'), { detail: 'ana@example.com' });

    const described = describeError(new Error('Migration x.sql failed', { cause }));

    expect(described.cause).toEqual({ type: 'Error', message: 'insert failed', stack: cause.stack });
    expect(JSON.stringify(described)).not.toContain('ana@example.com');
  });

  test('o que não é erro sai sem o conteúdo de um objeto', () => {
    expect(describeError('boom')).toEqual({ type: 'string', message: 'boom', stack: '' });
    expect(JSON.stringify(describeError({ password: 'x' }))).not.toContain('password');
  });
});
