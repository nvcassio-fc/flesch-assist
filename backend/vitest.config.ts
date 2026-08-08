import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const diretorioBackend = fileURLToPath(
  new URL('.', import.meta.url),
);
const contratoDiagnosticoV1 = fileURLToPath(
  new URL('../contracts/diagnostico/v1/index.ts', import.meta.url),
);
const contratoConversaV1 = fileURLToPath(
  new URL('../contracts/conversa/v1/index.ts', import.meta.url),
);

export default defineConfig({
  root: diretorioBackend,
  resolve: {
    alias: {
      '@flesch/contracts/diagnostico/v1': contratoDiagnosticoV1,
      '@flesch/contracts/conversa/v1': contratoConversaV1,
    },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.backend.ts'],
  },
});
