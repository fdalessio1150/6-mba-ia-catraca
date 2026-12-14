// Derruba o produto e os gates deste checkout. Os dados e as imagens ficam, a não ser com --wipe-data.
import { parseArgs } from 'node:util';
import { checkDocker, gatesStack, HarnessError, main, productStack, removeImage, stopStack } from './lib.mjs';

function readOptions() {
  try {
    return parseArgs({ options: { 'wipe-data': { type: 'boolean', default: false } } }).values;
  } catch {
    throw new HarnessError('Uso: npm run down [-- --wipe-data]');
  }
}

async function takeDown(name, stack, wipeData) {
  const found = await stopStack(stack, { wipeData });
  return { name, found, imageRemoved: wipeData && (await removeImage(stack)) };
}

await main(async () => {
  const wipeData = readOptions()['wipe-data'];
  await checkDocker();
  const stacks = [
    await takeDown('produto', productStack(), wipeData),
    await takeDown('gates', gatesStack(), wipeData),
  ];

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
