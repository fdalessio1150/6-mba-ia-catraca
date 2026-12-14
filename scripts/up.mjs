import { checkDocker, checkNode, checkPort, main, productStack, startStack } from './lib.mjs';

await main(async () => {
  const stack = productStack();
  checkNode();
  await checkDocker();
  await checkPort(stack);
  await startStack(stack);
  console.log(`\nCatraca no ar em http://localhost:${stack.port}`);
});
