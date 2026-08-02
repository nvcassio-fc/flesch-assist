import type {
  CodigoErroDiagnosticoV1,
  RespostaPortaDiagnosticoV1,
} from '@flesch/contracts/diagnostico/v1';
import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http';
import { performance } from 'node:perf_hooks';

import { ErroExecucaoDiagnosticoCancelada } from '../../aplicacao/diagnostico/caso-de-uso-analisar-diagnostico';
import { criarRespostaErroDiagnostico } from '../../aplicacao/diagnostico/respostas-diagnostico';
import type { ComposicaoBackend } from '../../composicao/composicao-backend';
import { composicaoBackendEstaPronta } from '../../composicao/composicao-backend';
import type { ResultadoAutenticacao } from '../autenticacao/autenticador-requisicao';
import { ROTA_ANALISE_DIAGNOSTICO_V1 } from '../configuracao-http';
import { criarControleConexao } from '../controle-conexao';
import {
  ErroLeituraCorpo,
  lerCorpoLimitado,
} from '../corpo-requisicao';
import {
  corpoDeclaradoExcedeLimite,
  interpretarEntradaDiagnostico,
  tipoConteudoEhJson,
} from '../entrada-diagnostico-http';
import {
  enviarJson,
  prepararRespostaDiagnosticoParaEnvio,
  statusHttpDaRespostaDiagnostico,
} from '../respostas-http';

type ResultadoEnvio = Readonly<{
  status: number;
  resposta: RespostaPortaDiagnosticoV1;
}>;

function enviarErro(
  respostaHttp: ServerResponse,
  status: number,
  codigo: CodigoErroDiagnosticoV1,
  mensagem: string,
  podeTentarNovamente: boolean,
  idCorrelacao: string,
): ResultadoEnvio {
  const resposta = prepararRespostaDiagnosticoParaEnvio(
    criarRespostaErroDiagnostico(
      codigo,
      mensagem,
      podeTentarNovamente,
      idCorrelacao,
    ),
    idCorrelacao,
  );
  enviarJson(respostaHttp, status, resposta, idCorrelacao);
  return { status, resposta };
}

function statusAutenticacao(
  motivo:
    | 'credencial_ausente'
    | 'credencial_invalida'
    | 'acesso_proibido'
    | 'servico_indisponivel',
) {
  if (motivo === 'acesso_proibido') {
    return 403;
  }
  if (motivo === 'servico_indisponivel') {
    return 503;
  }
  return 401;
}

export async function analisarDiagnosticoHttp(
  requisicao: IncomingMessage,
  respostaHttp: ServerResponse,
  composicao: ComposicaoBackend,
  opcoes: Readonly<{
    idCorrelacao: string;
    requestId: string;
    limiteCorpoBytes: number;
  }>,
) {
  const inicio = performance.now();
  const controle = criarControleConexao(requisicao, respostaHttp);
  let status: number | undefined;
  let codigoErro: string | undefined;
  let bytesRecebidos: number | undefined;
  let liberarConcorrencia: (() => void) | undefined;

  try {
    if (!composicaoBackendEstaPronta(composicao)) {
      const envio = enviarErro(
        respostaHttp,
        503,
        'SERVICO_INDISPONIVEL',
        'O serviço de diagnóstico não está disponível agora.',
        true,
        opcoes.idCorrelacao,
      );
      status = envio.status;
      codigoErro = envio.resposta.sucesso
        ? undefined
        : envio.resposta.erro.codigo;
      return;
    }

    if (!tipoConteudoEhJson(requisicao)) {
      const envio = enviarErro(
        respostaHttp,
        415,
        'REQUISICAO_INVALIDA',
        'O corpo deve usar application/json.',
        false,
        opcoes.idCorrelacao,
      );
      status = envio.status;
      codigoErro = 'REQUISICAO_INVALIDA';
      return;
    }

    if (
      corpoDeclaradoExcedeLimite(
        requisicao,
        opcoes.limiteCorpoBytes,
      )
    ) {
      const envio = enviarErro(
        respostaHttp,
        413,
        'REQUISICAO_INVALIDA',
        'O corpo da solicitação excede o limite permitido.',
        false,
        opcoes.idCorrelacao,
      );
      status = envio.status;
      codigoErro = 'REQUISICAO_INVALIDA';
      return;
    }

    const leitura = await lerCorpoLimitado(
      requisicao,
      opcoes.limiteCorpoBytes,
    );
    bytesRecebidos = leitura.bytes;
    if (leitura.tipo === 'excessivo') {
      const envio = enviarErro(
        respostaHttp,
        413,
        'REQUISICAO_INVALIDA',
        'O corpo da solicitação excede o limite permitido.',
        false,
        opcoes.idCorrelacao,
      );
      status = envio.status;
      codigoErro = 'REQUISICAO_INVALIDA';
      return;
    }

    let autenticacao: ResultadoAutenticacao;
    try {
      autenticacao = await composicao.autenticador.autenticar({
        metodo: 'POST',
        rota: ROTA_ANALISE_DIAGNOSTICO_V1,
        cabecalhos: requisicao.headers,
        idCorrelacao: opcoes.idCorrelacao,
        requestId: opcoes.requestId,
        sinal: controle.sinal,
      });
    } catch {
      if (!controle.estaAberta()) {
        return;
      }
      const envio = enviarErro(
        respostaHttp,
        503,
        'SERVICO_INDISPONIVEL',
        'O serviço de autenticação não está disponível agora.',
        true,
        opcoes.idCorrelacao,
      );
      status = envio.status;
      codigoErro = 'SERVICO_INDISPONIVEL';
      return;
    }
    if (!controle.estaAberta()) {
      return;
    }
    if (!autenticacao.autenticado) {
      const statusFalha = statusAutenticacao(autenticacao.motivo);
      const envio = enviarErro(
        respostaHttp,
        statusFalha,
        'SERVICO_INDISPONIVEL',
        statusFalha === 503
          ? 'O serviço de autenticação não está disponível agora.'
          : 'Não foi possível autenticar a solicitação.',
        statusFalha === 503,
        opcoes.idCorrelacao,
      );
      status = envio.status;
      codigoErro = 'SERVICO_INDISPONIVEL';
      return;
    }

    const rateLimit = composicao.rateLimiter.consumir(autenticacao.identidade.clienteId);
    if (!rateLimit.permitido) {
      respostaHttp.setHeader('Retry-After', Math.ceil(rateLimit.tentarNovamenteEmMs / 1000));
      const envio = enviarErro(respostaHttp, 429, 'LIMITE_ATINGIDO', 'O limite temporário do serviço foi atingido.', true, opcoes.idCorrelacao);
      status = envio.status; codigoErro = 'LIMITE_ATINGIDO'; return;
    }
    const entrada = interpretarEntradaDiagnostico(
      leitura.texto,
      requisicao.headers['x-execution-id'],
    );
    if (!entrada.valida) {
      const envio = enviarErro(
        respostaHttp,
        entrada.status,
        'REQUISICAO_INVALIDA',
        entrada.mensagem,
        false,
        opcoes.idCorrelacao,
      );
      status = envio.status;
      codigoErro = 'REQUISICAO_INVALIDA';
      return;
    }

    liberarConcorrencia = composicao.limiteConcorrencia.tentarAdquirir();
    if (!liberarConcorrencia) {
      const envio = enviarErro(respostaHttp, 429, 'LIMITE_ATINGIDO', 'O limite temporário do serviço foi atingido.', true, opcoes.idCorrelacao);
      status = envio.status; codigoErro = 'LIMITE_ATINGIDO'; return;
    }
    const reservaOrcamento = composicao.orcamento.tentarReservar(composicao.custoMaximoPorRequisicaoMicroUsd);
    if (!reservaOrcamento) {
      const envio = enviarErro(respostaHttp, 429, 'LIMITE_ATINGIDO', 'O orçamento temporário do serviço foi atingido.', true, opcoes.idCorrelacao);
      status = envio.status; codigoErro = 'LIMITE_ATINGIDO'; return;
    }

    const respostaCasoDeUso = await composicao.casoDeUso.executar(
      entrada.solicitacao,
      {
        idCorrelacao: opcoes.idCorrelacao,
        sinal: controle.sinal,
      },
    );
    if (!controle.estaAberta()) {
      return;
    }

    const respostaFinal = prepararRespostaDiagnosticoParaEnvio(
      respostaCasoDeUso,
      opcoes.idCorrelacao,
    );
    status = statusHttpDaRespostaDiagnostico(respostaFinal);
    codigoErro = respostaFinal.sucesso
      ? undefined
      : respostaFinal.erro.codigo;
    enviarJson(
      respostaHttp,
      status,
      respostaFinal,
      opcoes.idCorrelacao,
    );
  } catch (erro) {
    if (
      erro instanceof ErroExecucaoDiagnosticoCancelada ||
      erro instanceof ErroLeituraCorpo ||
      controle.foiDesconectada()
    ) {
      return;
    }
    const envio = enviarErro(
      respostaHttp,
      500,
      'ERRO_INTERNO',
      'Ocorreu uma falha interna no diagnóstico.',
      false,
      opcoes.idCorrelacao,
    );
    status = envio.status;
    codigoErro = 'ERRO_INTERNO';
  } finally {
    const desconectada = controle.foiDesconectada();
    try {
      composicao.registroOperacional.registrar({
        tipo: desconectada
          ? 'requisicao_cancelada'
          : status === undefined
            ? 'falha_interna'
            : 'requisicao_concluida',
        idCorrelacao: opcoes.idCorrelacao,
        requestId: opcoes.requestId,
        metodo: 'POST',
        rota: ROTA_ANALISE_DIAGNOSTICO_V1,
        duracaoMs: Math.max(0, performance.now() - inicio),
        ...(status === undefined ? {} : { statusHttp: status }),
        ...(codigoErro ? { codigoErro } : {}),
        ...(bytesRecebidos === undefined
          ? {}
          : { bytesRecebidos }),
      });
    } catch {
      // O registro operacional nunca deve afetar a resposta HTTP.
    }
    controle.limpar();
    liberarConcorrencia?.();
    composicao.metricas.incrementar('backend_requisicoes_total', { rota: ROTA_ANALISE_DIAGNOSTICO_V1, status: String(status ?? 0) });
  }
}
