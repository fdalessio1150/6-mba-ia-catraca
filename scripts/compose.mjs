// Repassa os argumentos ao docker compose, com o projeto e a imagem deste checkout.
import { compose, main, productStack } from './lib.mjs';

await main(() => compose(productStack(), process.argv.slice(2)));
