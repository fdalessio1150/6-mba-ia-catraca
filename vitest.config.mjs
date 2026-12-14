import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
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
    ],
  },
});
