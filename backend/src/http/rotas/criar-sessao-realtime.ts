import {
  VERSAO_CONTRATO_REALTIME_V1,
  type CodigoErroSessaoRealtimeV1,
  type RespostaSessaoRealtimeV1,
} from '@flesch/contracts/realtime/v1';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';

import {
  composicaoRealtimeEstaPronta,
  type ComposicaoBackend,
} from '../../composicao/composicao-backend';
import { ErroGeracaoSessaoRealtime } from '../../infra/realtime/openai/gerador-sessao-realtime-openai';
import type { ResultadoAutenticacao } from '../autenticacao/autenticador-requisicao';
import { ROTA_SESSAO_REALTIME_V1 } from '../configuracao-http';
import { criarControleConexao } from '../controle-conexao';
import { enviarJson } from '../respostas-http';

type OpcoesRotaRealtime = Readonly<{
  idCorrelacao: string;
  requestId: string;
}>;

function respostaErro(
  codigo: CodigoErroSessaoRealtimeV1,
  mensagem: string,
  idCorrelacao: string,
): RespostaSessaoRealtimeV1 {
  return {
    sucesso: false,
    versao: VERSAO_CONTRATO_REALTIME_V1,
    erro: {
      codigo,
      mensagem,
      podeTentarNovamente: true,
      idCorrelacao,
    },
  };
}

function mapearFalha(erro: unknown) {
  if (!(erro instanceof ErroGeracaoSessaoRealtime)) {
    return { status: 503, codigo: 'SERVICO_INDISPONIVEL' } as const;
  }
  if (erro.tipo === 'limite_atingido') {
    return { status: 429, codigo: 'LIMITE_ATINGIDO' } as const;
  }
  if (erro.tipo === 'tempo_limite') {
    return { status: 504, codigo: 'TEMPO_LIMITE' } as const;
  }
  if (erro.tipo === 'resposta_invalida') {
    return { status: 502, codigo: 'RESPOSTA_INVALIDA' } as const;
  }
  return { status: 503, codigo: 'SERVICO_INDISPONIVEL' } as const;
}

export async function criarSessaoRealtimeHttp(
  requisicao: IncomingMessage,
  respostaHttp: ServerResponse,
  composicao: ComposicaoBackend,
  opcoes: OpcoesRotaRealtime,
) {
  const inicio = performance.now();
  const controle = criarControleConexao(requisicao, respostaHttp);
  let status: number | undefined;
  let codigoErro: string | undefined;
  let liberarConcorrencia: (() => void) | undefined;

  const enviarErro = (
    statusHttp: number,
    codigo: CodigoErroSessaoRealtimeV1,
    mensagem: string,
  ) => {
    enviarJson(
      respostaHttp,
      statusHttp,
      respostaErro(codigo, mensagem, opcoes.idCorrelacao),
      opcoes.idCorrelacao,
    );
    status = statusHttp;
    codigoErro = codigo;
  };

  try {
    if (!composicaoRealtimeEstaPronta(composicao)) {
      enviarErro(
        503,
        'SERVICO_INDISPONIVEL',
        'O serviço de voz em tempo real não está disponível agora.',
      );
      return;
    }

    let autenticacao: ResultadoAutenticacao;
    try {
      autenticacao = await composicao.autenticador.autenticar({
        metodo: 'POST',
        rota: ROTA_SESSAO_REALTIME_V1,
        cabecalhos: requisicao.headers,
        idCorrelacao: opcoes.idCorrelacao,
        requestId: opcoes.requestId,
        sinal: controle.sinal,
      });
    } catch {
      if (controle.estaAberta()) {
        enviarErro(
          503,
          'SERVICO_INDISPONIVEL',
          'O serviço de autenticação não está disponível agora.',
        );
      }
      return;
    }

    if (!controle.estaAberta()) return;
    if (!autenticacao.autenticado) {
      const statusAuth =
        autenticacao.motivo === 'acesso_proibido'
          ? 403
          : autenticacao.motivo === 'servico_indisponivel'
            ? 503
            : 401;
      enviarErro(
        statusAuth,
        'SERVICO_INDISPONIVEL',
        statusAuth === 503
          ? 'O serviço de autenticação não está disponível agora.'
          : 'Não foi possível autenticar a solicitação.',
      );
      return;
    }

    const rate = composicao.rateLimiter.consumir(
      autenticacao.identidade.clienteId,
    );
    if (!rate.permitido) {
      respostaHttp.setHeader(
        'Retry-After',
        Math.ceil(rate.tentarNovamenteEmMs / 1_000),
      );
      enviarErro(
        429,
        'LIMITE_ATINGIDO',
        'O limite temporário do serviço foi atingido.',
      );
      return;
    }

    liberarConcorrencia = composicao.limiteConcorrencia.tentarAdquirir();
    if (!liberarConcorrencia) {
      enviarErro(
        429,
        'LIMITE_ATINGIDO',
        'O limite de concorrência foi atingido.',
      );
      return;
    }

    const sessao = await composicao.geradorSessaoRealtime.gerar({
      clienteId: autenticacao.identidade.clienteId,
      sinal: controle.sinal,
    });
    if (!controle.estaAberta()) return;

    const resposta: RespostaSessaoRealtimeV1 = {
      sucesso: true,
      versao: VERSAO_CONTRATO_REALTIME_V1,
      ...sessao,
      metadados: { idCorrelacao: opcoes.idCorrelacao },
    };
    status = 200;
    enviarJson(respostaHttp, status, resposta, opcoes.idCorrelacao);
  } catch (erro) {
    if (controle.foiDesconectada()) return;
    const falha = mapearFalha(erro);
    enviarErro(
      falha.status,
      falha.codigo,
      'Não foi possível iniciar a conversa por voz agora.',
    );
  } finally {
    liberarConcorrencia?.();
    controle.limpar();
    try {
      composicao.registroOperacional.registrar({
        tipo:
          controle.foiDesconectada()
            ? 'requisicao_cancelada'
            : status === undefined
              ? 'falha_interna'
              : 'requisicao_concluida',
        idCorrelacao: opcoes.idCorrelacao,
        requestId: opcoes.requestId,
        metodo: 'POST',
        rota: ROTA_SESSAO_REALTIME_V1,
        duracaoMs: Math.max(0, performance.now() - inicio),
        ...(status === undefined ? {} : { statusHttp: status }),
        ...(codigoErro ? { codigoErro } : {}),
      });
    } catch {
      // Observabilidade nunca altera a resposta.
    }
    composicao.metricas.incrementar('backend_requisicoes_total', {
      rota: ROTA_SESSAO_REALTIME_V1,
      status: String(status ?? 0),
    });
  }
}
