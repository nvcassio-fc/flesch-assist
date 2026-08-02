import type { AddressInfo } from 'node:net';

import type { ComposicaoBackend } from '../../src/composicao/composicao-backend';
import { criarServidorHttp } from '../../src/http/criar-servidor-http';

export async function iniciarServidorTeste(
  composicao: ComposicaoBackend,
  limiteCorpoDiagnosticoBytes = 32 * 1_024,
) {
  const servidor = criarServidorHttp(
    composicao,
    { limiteCorpoDiagnosticoBytes },
    () => 'correlacao-teste',
    () => 'request-teste',
  );
  await new Promise<void>((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', () => {
      servidor.removeListener('error', reject);
      resolve();
    });
  });
  const endereco = servidor.address() as AddressInfo;

  return {
    servidor,
    urlBase: `http://127.0.0.1:${endereco.port}`,
    async encerrar() {
      await new Promise<void>((resolve, reject) => {
        servidor.close((erro) => (erro ? reject(erro) : resolve()));
      });
    },
  };
}
