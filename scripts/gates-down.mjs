// Derruba o ambiente dos gates interrompidos e mantém o volume. Só o gates.mjs o chama.
import { gatesStack, main, stopStack } from './lib.mjs';

await main(async () => {
  await stopStack(gatesStack());
});
