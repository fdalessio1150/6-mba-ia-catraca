import { describe, expect, test } from 'vitest';
import { PaymentSimulatedGateway } from '@/out/gateway/payment.simulated.js';

const now = new Date('2099-01-01T12:00:00Z');

function decide(cardNumber: string, random: number, delayFactor = 1) {
  const gateway = new PaymentSimulatedGateway({ delayFactor }, () => random);
  const { approved, respondAt } = gateway.decide(cardNumber, now);
  return { approved, seconds: (respondAt.getTime() - now.getTime()) / 1000 };
}

describe('a tabela do rascunho, no modo padrão (A10 da spec da F04)', () => {
  test.each([
    ['4000000000000001', true, 2, 4],
    ['4000000000000002', false, 2, 4],
    ['4000000000000003', true, 30, 38],
    ['4000000000000004', false, 30, 38],
    ['4000000000000009', false, 2, 4],
    ['4000000000009999', false, 2, 4],
  ])('final de %s: aprovado %s, entre %i e %i s', (card, approved, min, max) => {
    expect(decide(card, 0)).toEqual({ approved, seconds: min });
    expect(decide(card, 0.5)).toEqual({ approved, seconds: (min + max) / 2 });
    expect(decide(card, 0.999999).seconds).toBeLessThan(max);
    expect(decide(card, 0.999999).seconds).toBeGreaterThan(min);
  });

  test('só os quatro últimos dígitos decidem', () => {
    expect(decide('1111111111110001', 0).approved).toBe(true);
    expect(decide('0000000000000003', 0).approved).toBe(true);
  });
});

describe('o fator (A11 da spec da F04)', () => {
  test('multiplica a demora, e não muda o resultado', () => {
    expect(decide('4000000000000001', 0, 0.1)).toEqual({ approved: true, seconds: 0.2 });
    expect(decide('4000000000000001', 0.999999, 0.1).seconds).toBeLessThanOrEqual(0.4);
    expect(decide('4000000000000004', 0, 0.1)).toEqual({ approved: false, seconds: 3 });
    expect(decide('4000000000000003', 0.999999, 0.1).seconds).toBeLessThanOrEqual(3.8);
  });
});

test('o sorteio é uniforme entre os extremos, e o gateway usa um valor por decisão', () => {
  const draws: number[] = [];
  const gateway = new PaymentSimulatedGateway({ delayFactor: 1 }, () => {
    draws.push(0.25);
    return 0.25;
  });

  const { respondAt } = gateway.decide('4000000000000001', now);

  expect(draws).toHaveLength(1);
  expect(respondAt.getTime() - now.getTime()).toBe(2500);
});
