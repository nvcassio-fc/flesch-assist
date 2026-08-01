import {
  validarSolicitacaoDiagnosticoV1,
  type SolicitacaoDiagnosticoV1,
} from '@flesch/contracts/diagnostico/v1';
import type { IncomingMessage } from 'node:http';

export type FalhaEntradaDiagnosticoHttp = Readonly<{
  valida: false;
  status: 400 | 422;
  mensagem: string;
}>;

export type ResultadoEntradaDiagnosticoHttp =
  | Readonly<{
      valida: true;
      solicitacao: SolicitacaoDiagnosticoV1;
    }>
  | FalhaEntradaDiagnosticoHttp;

export function tipoConteudoEhJson(requisicao: IncomingMessage) {
  const tipo = requisicao.headers['content-type'];
  return (
    typeof tipo === 'string' &&
    /^application\/json(?:\s*;|$)/i.test(tipo)
  );
}

export function corpoDeclaradoExcedeLimite(
  requisicao: IncomingMessage,
  limiteBytes: number,
) {
  const valor = requisicao.headers['content-length'];
  if (valor === undefined) {
    return false;
  }
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
    return true;
  }
  return Number(valor) > limiteBytes;
}

export function interpretarEntradaDiagnostico(
  texto: string,
  execucaoIdCabecalho: string | readonly string[] | undefined,
): ResultadoEntradaDiagnosticoHttp {
  let corpo: unknown;
  try {
    corpo = JSON.parse(texto) as unknown;
  } catch {
    return {
      valida: false,
      status: 400,
      mensagem: 'O corpo da solicitação não contém JSON válido.',
    };
  }

  const validacao = validarSolicitacaoDiagnosticoV1(corpo);
  if (!validacao.valido) {
    return {
      valida: false,
      status: 422,
      mensagem: 'A solicitação não é compatível com o contrato V1.',
    };
  }

  if (
    typeof execucaoIdCabecalho !== 'string' ||
    execucaoIdCabecalho !== validacao.valor.execucaoId
  ) {
    return {
      valida: false,
      status: 400,
      mensagem: 'X-Execution-Id não corresponde à solicitação.',
    };
  }

  return { valida: true, solicitacao: validacao.valor };
}
