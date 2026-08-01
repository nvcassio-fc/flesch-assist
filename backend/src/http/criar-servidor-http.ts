import { createServer } from 'node:http';

import type { ComposicaoBackend } from '../composicao/composicao-backend';
import type { CriadorIdCorrelacao } from './correlacao-requisicao';
import { criarIdCorrelacao } from './correlacao-requisicao';
import {
  normalizarConfiguracaoHttp,
  ROTA_ANALISE_DIAGNOSTICO_V1,
  ROTA_HEALTH,
  type ConfiguracaoHttpBackend,
} from './configuracao-http';
import { enviarJson } from './respostas-http';
import { analisarDiagnosticoHttp } from './rotas/analisar-diagnostico';
import { responderHealth } from './rotas/health';

export function criarServidorHttp(
  composicao: ComposicaoBackend,
  configuracao: ConfiguracaoHttpBackend = {},
  criadorCorrelacao: CriadorIdCorrelacao = criarIdCorrelacao,
) {
  const configuracaoNormalizada =
    normalizarConfiguracaoHttp(configuracao);

  return createServer((requisicao, resposta) => {
    const idCorrelacao = criadorCorrelacao();
    const url = new URL(
      requisicao.url ?? '/',
      'http://flesch-assist.local',
    );

    if (url.pathname === ROTA_HEALTH) {
      if (requisicao.method !== 'GET') {
        resposta.setHeader('Allow', 'GET');
        enviarJson(
          resposta,
          405,
          { erro: 'Método não permitido.' },
          idCorrelacao,
        );
        return;
      }
      responderHealth(resposta, composicao, idCorrelacao);
      return;
    }

    if (url.pathname === ROTA_ANALISE_DIAGNOSTICO_V1) {
      if (requisicao.method !== 'POST') {
        resposta.setHeader('Allow', 'POST');
        enviarJson(
          resposta,
          405,
          { erro: 'Método não permitido.' },
          idCorrelacao,
        );
        return;
      }
      void analisarDiagnosticoHttp(
        requisicao,
        resposta,
        composicao,
        {
          idCorrelacao,
          limiteCorpoBytes:
            configuracaoNormalizada.limiteCorpoDiagnosticoBytes,
        },
      );
      return;
    }

    enviarJson(
      resposta,
      404,
      { erro: 'Rota não encontrada.' },
      idCorrelacao,
    );
  });
}
