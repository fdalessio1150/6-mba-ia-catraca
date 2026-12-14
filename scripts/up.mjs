import { main, productStack, startStack } from './lib.mjs';

await main(async () => {
  const stack = productStack();
  await startStack(stack);
  console.log(`\nCatraca no ar em http://localhost:${stack.port}`);
});
