import type { ServerResponse } from 'node:http';
import type { ComposicaoBackend } from '../../composicao/composicao-backend';
import { composicaoBackendEstaPronta, composicaoConversaEstaPronta } from '../../composicao/composicao-backend';
import { enviarJson } from '../respostas-http';

export function responderReadiness(resposta: ServerResponse, composicao: ComposicaoBackend, idCorrelacao: string) {
  const pronta = composicaoBackendEstaPronta(composicao) && composicaoConversaEstaPronta(composicao) && composicao.cicloVida.pronto() && !composicao.cicloVida.encerrando();
  return { status: pronta ? 200 : 503, enviado: enviarJson(resposta, pronta ? 200 : 503, { status: pronta ? 'pronto' : 'indisponivel', servico: 'flesch-assist-backend' }, idCorrelacao) };
}
