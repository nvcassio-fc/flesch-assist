import { createHash, timingSafeEqual } from 'node:crypto';

import type {
  AutenticadorRequisicao,
  ContextoAutenticacaoRequisicao,
  ResultadoAutenticacao,
} from './autenticador-requisicao';

export const TAMANHO_MINIMO_TOKEN_AUTENTICACAO_BYTES = 32;

function hash(valor: string) {
  return createHash('sha256').update(valor, 'utf8').digest();
}

export class AutenticadorTokenEstatico implements AutenticadorRequisicao {
  private readonly hashToken: Buffer;

  constructor(token: string, private readonly clienteId: string) {
    if (Buffer.byteLength(token, 'utf8') < TAMANHO_MINIMO_TOKEN_AUTENTICACAO_BYTES) {
      throw new Error('token de autenticação deve possuir pelo menos 32 bytes.');
    }
    if (clienteId.trim().length === 0) {
      throw new Error('clienteId deve ser informado.');
    }
    this.hashToken = hash(token);
  }

  async autenticar(
    contexto: ContextoAutenticacaoRequisicao,
  ): Promise<ResultadoAutenticacao> {
    const valor = contexto.cabecalhos.authorization;
    if (typeof valor !== 'string') {
      return { autenticado: false, motivo: 'credencial_ausente' };
    }
    const correspondencia = /^Bearer ([^\s]+)$/.exec(valor);
    if (!correspondencia) {
      return { autenticado: false, motivo: 'credencial_invalida' };
    }
    const recebido = hash(correspondencia[1]);
    if (!timingSafeEqual(recebido, this.hashToken)) {
      return { autenticado: false, motivo: 'credencial_invalida' };
    }
    return { autenticado: true, identidade: { clienteId: this.clienteId } };
  }
}
