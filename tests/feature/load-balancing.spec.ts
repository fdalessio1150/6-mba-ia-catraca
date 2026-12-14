import { expect, test } from 'vitest';
import { webUrl } from '../_shared/stack.js';

test('pedidos seguidos passam pelas duas instâncias', async () => {
  const answers: string[] = [];
  for (let request = 0; request < 10; request++) {
    const response = await fetch(`${webUrl()}/health`);
    expect(response.status).toBe(200);
    answers.push(response.headers.get('x-instance') ?? 'sem X-Instance');
  }

  expect(new Set(answers)).toEqual(new Set(['app1', 'app2']));
});
