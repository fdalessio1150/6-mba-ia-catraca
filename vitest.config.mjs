import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    // Sem isto, rodado por um agente, o Vitest não lista os arquivos que passaram.
    reporters: ['default'],
    // Acima dos 5 s padrão: há teste que espera a resposta atrasada do gateway.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    projects: [
      {
        extends: true,
        test: {
          name: 'main',
          include: ['src/**/*.spec.ts', 'tests/{architecture,db,feature,scripts}/**/*.spec.ts'],
        },
      },
      {
        // Estes param e sobem a stack dos gates: rodam depois do main, noutra execução, e um de cada vez.
        extends: true,
        test: {
          name: 'restart',
          include: ['tests/restart/**/*.spec.ts'],
          fileParallelism: false,
          // Acima da soma dos prazos da subida, para quem falha ser ela, com o log do serviço.
          testTimeout: 300_000,
          hookTimeout: 300_000,
        },
      },
    ],
  },
});
