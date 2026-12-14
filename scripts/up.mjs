import {
  checkDocker,
  checkNode,
  checkPort,
  HarnessError,
  main,
  productStack,
  readArguments,
  startStack,
  withLock,
} from './lib.mjs';

await main(async () => {
  readArguments('npm run up, sem opções. Para apagar os dados: npm run down -- --wipe-data');
  const stack = productStack();
  checkNode();
  await checkDocker();
  await withLock(stack, () => start(stack));
  console.log(`\nCatraca no ar em http://localhost:${stack.port}`);
});

async function start(stack) {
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
}
