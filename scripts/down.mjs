// Derruba o produto e os gates deste checkout. Os dados ficam, a não ser com --wipe-data.
import { parseArgs } from 'node:util';
import { checkDocker, gatesStack, HarnessError, main, productStack, stopStack } from './lib.mjs';

function readOptions() {
  try {
    return parseArgs({ options: { 'wipe-data': { type: 'boolean', default: false } } }).values;
  } catch {
    throw new HarnessError('Uso: npm run down [-- --wipe-data]');
  }
}

await main(async () => {
  const wipeData = readOptions()['wipe-data'];
  await checkDocker();
  const stacks = [
    { name: 'produto', found: await stopStack(productStack(), { wipeData }) },
    { name: 'gates', found: await stopStack(gatesStack(), { wipeData }) },
  ];

  console.log();
  for (const { name, found } of stacks) {
    if (found.running) {
      console.log(`Derrubado: ${name}.`);
    }
    if (found.data) {
      console.log(`Dados apagados: ${name}.`);
    }
  }
  if (!stacks.some(({ found }) => found.running)) {
    console.log('Nada no ar.');
  }
});
