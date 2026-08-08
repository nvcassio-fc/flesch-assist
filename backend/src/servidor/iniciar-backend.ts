import type { Server } from 'node:http';

import { criarComposicaoImplantavel } from '../composicao/criar-composicao-implantavel';
import { carregarConfiguracaoAmbiente } from '../configuracao/configuracao-ambiente';
import { criarServidorHttp } from '../http/criar-servidor-http';

export type BackendEmExecucao = Readonly<{ servidor: Server; desligar(): Promise<void> }>;

export async function iniciarBackend(env: Readonly<Record<string, string | undefined>> = process.env): Promise<BackendEmExecucao> {
  const config = carregarConfiguracaoAmbiente(env);
  let pronto = false; let encerrando = false;
  const cicloVida = { pronto: () => pronto, encerrando: () => encerrando };
  const composicao = criarComposicaoImplantavel(config, cicloVida);
  const servidor = criarServidorHttp(composicao, {
    limiteCorpoDiagnosticoBytes: config.limiteCorpoBytes,
    limiteCorpoConversaBytes: config.limiteCorpoBytes,
  });
  await new Promise<void>((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(config.port, config.host, () => { servidor.off('error', reject); pronto = true; resolve(); });
  });
  return {
    servidor,
    async desligar() {
      if (encerrando) return;
      encerrando = true; pronto = false;
      await new Promise<void>((resolve) => {
        const temporizador = setTimeout(() => { servidor.closeAllConnections(); resolve(); }, config.shutdownTimeoutMs);
        temporizador.unref();
        servidor.close(() => { clearTimeout(temporizador); resolve(); });
        servidor.closeIdleConnections();
      });
    },
  };
}
