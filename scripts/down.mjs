// Derruba o produto e os gates deste checkout. Os dados e as imagens ficam, a não ser com --wipe-data.
import { parseArgs } from 'node:util';
import {
  checkDocker,
  gatesStack,
  HarnessError,
  main,
  productStack,
  removeImage,
  stopStack,
  withLock,
} from './lib.mjs';

function readOptions() {
  let options;
  try {
    options = parseArgs({ options: { 'wipe-data': { type: 'boolean', default: false } } }).values;
  } catch {
    throw new HarnessError('Uso: npm run down [-- --wipe-data]');
  }
  // Sem o "--", o npm fica com a opção e só a repassa como variável.
  if (process.env.npm_config_wipe_data !== undefined && !options['wipe-data']) {
    throw new HarnessError('Nada foi derrubado: faltou o "--" antes da opção. Use: npm run down -- --wipe-data');
  }
  return options;
}

async function takeDown(name, stack, wipeData) {
  const found = await stopStack(stack, { wipeData });
  return { name, found, imageRemoved: wipeData && (await removeImage(stack)) };
}

await main(async () => {
  const wipeData = readOptions()['wipe-data'];
  await checkDocker();
  const product = productStack();
  const gates = gatesStack();
  const stacks = await withLock(product, () =>
    withLock(gates, async () => [
      await takeDown('produto', product, wipeData),
      await takeDown('gates', gates, wipeData),
    ]),
  );

  console.log();
  for (const { name, found, imageRemoved } of stacks) {
    if (found.running) {
      console.log(`Derrubado: ${name}.`);
    }
    if (found.data) {
      console.log(`Dados apagados: ${name}.`);
    }
    if (imageRemoved) {
      console.log(`Imagem apagada: ${name}.`);
    }
  }
  if (!stacks.some(({ found }) => found.running)) {
    console.log('Nada no ar.');
  }
});
