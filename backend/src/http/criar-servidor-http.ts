import { createServer } from 'node:http';

import type { ComposicaoBackend } from '../composicao/composicao-backend';
import type { CriadorIdCorrelacao } from './correlacao-requisicao';
import { criarIdCorrelacao } from './correlacao-requisicao';
import {
  normalizarConfiguracaoHttp,
  ROTA_ANALISE_DIAGNOSTICO_V1,
  ROTA_CONVERSA_V1,
  ROTA_HEALTH,
  ROTA_READINESS,
  ROTA_SESSAO_REALTIME_V1,
  type ConfiguracaoHttpBackend,
} from './configuracao-http';
import { enviarJson } from './respostas-http';
import { analisarDiagnosticoHttp } from './rotas/analisar-diagnostico';
import { responderHealth } from './rotas/health';
import { responderReadiness } from './rotas/readiness';
import { responderConversaHttp } from './rotas/responder-conversa';
import { criarSessaoRealtimeHttp } from './rotas/criar-sessao-realtime';
import { criarRequestId, type CriadorRequestId } from './request-id';

export function criarServidorHttp(
  composicao: ComposicaoBackend,
  configuracao: ConfiguracaoHttpBackend = {},
  criadorCorrelacao: CriadorIdCorrelacao = criarIdCorrelacao,
  criadorRequest: CriadorRequestId = criarRequestId,
) {
  const configuracaoNormalizada =
    normalizarConfiguracaoHttp(configuracao);

  return createServer((requisicao, resposta) => {
    const idCorrelacao = criadorCorrelacao();
    const requestId = criadorRequest();
    resposta.setHeader('X-Request-Id', requestId);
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
      responderHealth(resposta, idCorrelacao);
      return;
    }

    if (url.pathname === ROTA_READINESS) {
      if (requisicao.method !== 'GET') { resposta.setHeader('Allow', 'GET'); enviarJson(resposta, 405, { erro: 'Método não permitido.' }, idCorrelacao); return; }
      responderReadiness(resposta, composicao, idCorrelacao);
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
          requestId,
          limiteCorpoBytes:
            configuracaoNormalizada.limiteCorpoDiagnosticoBytes,
        },
      );
      return;
    }

    if (url.pathname === ROTA_CONVERSA_V1) {
      if (requisicao.method !== 'POST') { resposta.setHeader('Allow', 'POST'); enviarJson(resposta, 405, { erro: 'Metodo nao permitido.' }, idCorrelacao); return; }
      void responderConversaHttp(requisicao, resposta, composicao, { idCorrelacao, requestId, limiteCorpoBytes: configuracaoNormalizada.limiteCorpoConversaBytes });
      return;
    }

    if (url.pathname === ROTA_SESSAO_REALTIME_V1) {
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
      void criarSessaoRealtimeHttp(requisicao, resposta, composicao, {
        idCorrelacao,
        requestId,
      });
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
