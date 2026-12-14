import { checkDocker, checkNode, checkPort, HarnessError, main, productStack, startStack } from './lib.mjs';

await main(async () => {
  const stack = productStack();
  checkNode();
  await checkDocker();
  await checkPort(stack);
  try {
    await startStack(stack);
  } catch (error) {
    if (!(error instanceof HarnessError)) {
      throw error;
    }
    // Nada é derrubado, para quem investiga ver o estado como ficou.
    throw new HarnessError(
      `${error.message}\nO que já subiu continua no ar. Corrija e rode "npm run up" de novo, ou derrube com "npm run down".`,
    );
  }
  console.log(`\nCatraca no ar em http://localhost:${stack.port}`);
});
