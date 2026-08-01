import type { ServerResponse } from 'node:http';

import type { ComposicaoBackend } from '../../composicao/composicao-backend';
import { composicaoBackendEstaPronta } from '../../composicao/composicao-backend';
import { enviarJson } from '../respostas-http';

export function responderHealth(
  resposta: ServerResponse,
  composicao: ComposicaoBackend,
  idCorrelacao: string,
) {
  const pronta = composicaoBackendEstaPronta(composicao);
  return {
    status: pronta ? 200 : 503,
    enviado: enviarJson(
      resposta,
      pronta ? 200 : 503,
      {
        status: pronta ? 'ok' : 'indisponivel',
        servico: 'flesch-assist-backend',
        composicao: pronta ? 'pronta' : 'incompleta',
      },
      idCorrelacao,
    ),
  };
}
