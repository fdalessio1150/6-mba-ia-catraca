import { describe, expect, test } from 'vitest';
import { workerConfig } from '@/in/worker/worker.config.js';

describe('workerConfig (A11)', () => {
  test('fator 1: o intervalo do modo padrão', () => {
    expect(workerConfig(500, 1)).toEqual({ intervalMs: 500 });
  });

  test('fator 0,1: um décimo, que é o piso de 50 ms', () => {
    expect(workerConfig(500, 0.1)).toEqual({ intervalMs: 50 });
  });

  test('nunca abaixo do piso de 50 ms', () => {
    expect(workerConfig(500, 0.01)).toEqual({ intervalMs: 50 });
    expect(workerConfig(10, 1)).toEqual({ intervalMs: 50 });
  });

  test('acima do piso, o fator multiplica', () => {
    expect(workerConfig(500, 0.5)).toEqual({ intervalMs: 250 });
    expect(workerConfig(500, 2)).toEqual({ intervalMs: 1000 });
  });
});
