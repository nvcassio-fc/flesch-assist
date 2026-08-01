import type { RespostaPortaDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';
import { validarRespostaPortaDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';
import type { ServerResponse } from 'node:http';

import { criarRespostaErroDiagnostico } from '../aplicacao/diagnostico/respostas-diagnostico';

export function podeEscreverResposta(resposta: ServerResponse) {
  return !resposta.destroyed && !resposta.writableEnded;
}

export function enviarJson(
  resposta: ServerResponse,
  status: number,
  corpo: unknown,
  idCorrelacao?: string,
) {
  if (!podeEscreverResposta(resposta)) {
    return false;
  }

  const serializado = JSON.stringify(corpo);
  resposta.statusCode = status;
  resposta.setHeader('Content-Type', 'application/json; charset=utf-8');
  resposta.setHeader('Content-Length', Buffer.byteLength(serializado));
  resposta.setHeader('X-Content-Type-Options', 'nosniff');
  if (idCorrelacao) {
    resposta.setHeader('X-Correlation-Id', idCorrelacao);
  }
  resposta.end(serializado);
  return true;
}

export function prepararRespostaDiagnosticoParaEnvio(
  resposta: RespostaPortaDiagnosticoV1,
  idCorrelacao: string,
): RespostaPortaDiagnosticoV1 {
  if (!resposta.sucesso && resposta.erro.codigo === 'CANCELADO') {
    return criarRespostaErroDiagnostico(
      'ERRO_INTERNO',
      'Ocorreu uma falha interna no diagnóstico.',
      false,
      idCorrelacao,
    );
  }
  const validacao = validarRespostaPortaDiagnosticoV1(resposta);
  return validacao.valido
    ? validacao.valor
    : criarRespostaErroDiagnostico(
        'ERRO_INTERNO',
        'Ocorreu uma falha interna no diagnóstico.',
        false,
        idCorrelacao,
      );
}

export function statusHttpDaRespostaDiagnostico(
  resposta: RespostaPortaDiagnosticoV1,
) {
  if (resposta.sucesso) {
    return 200;
  }
  switch (resposta.erro.codigo) {
    case 'REQUISICAO_INVALIDA':
      return 422;
    case 'SERVICO_INDISPONIVEL':
      return 503;
    case 'TEMPO_LIMITE':
      return 504;
    case 'LIMITE_ATINGIDO':
      return 429;
    case 'RESPOSTA_INVALIDA':
      return 502;
    case 'ERRO_INTERNO':
      return 500;
    case 'CANCELADO':
      return 500;
  }
}
