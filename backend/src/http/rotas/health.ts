import type { ServerResponse } from 'node:http';
import { enviarJson } from '../respostas-http';

// Liveness deliberadamente constante: não consulta composição, segredos, SDK ou rede.
export function responderHealth(resposta: ServerResponse, idCorrelacao: string) {
  return { status: 200, enviado: enviarJson(resposta, 200, { status: 'ok', servico: 'flesch-assist-backend' }, idCorrelacao) };
}
