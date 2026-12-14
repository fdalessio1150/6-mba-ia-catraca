// Derruba o produto e os gates deste checkout. Os dados e as imagens ficam, a não ser com --wipe-data.
import {
  checkDocker,
  gatesStack,
  main,
  productStack,
  readArguments,
  removeImage,
  stopStack,
  withLock,
} from './lib.mjs';

async function takeDown(name, stack, wipeData) {
  const found = await stopStack(stack, { wipeData });
  return { name, found, imageRemoved: wipeData && (await removeImage(stack)) };
}

await main(async () => {
  const usage = 'npm run down, ou, para apagar também os dados, npm run down -- --wipe-data';
  const wipeData = readArguments(usage, ['--wipe-data']).includes('--wipe-data');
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
