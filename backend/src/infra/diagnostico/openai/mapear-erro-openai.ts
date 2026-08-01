import OpenAI from 'openai';

import type { FalhaInternaProvedorDiagnostico } from '../../../dominio/diagnostico/resultado-interno-provedor-diagnostico';

export type FalhaMapeadaOpenAI = Readonly<{
  falha: FalhaInternaProvedorDiagnostico;
  recuperavel: boolean;
}>;

function obterStatusHttp(erro: unknown) {
  if (erro instanceof OpenAI.APIError) {
    return erro.status;
  }
  if (
    typeof erro === 'object' &&
    erro !== null &&
    'status' in erro &&
    typeof erro.status === 'number'
  ) {
    return erro.status;
  }
  return undefined;
}

function obterNomeErro(erro: unknown) {
  return erro instanceof Error ? erro.name : undefined;
}

export function erroOpenAIFoiInterrupcao(
  erro: unknown,
  sinal: AbortSignal,
) {
  return (
    sinal.aborted ||
    erro instanceof OpenAI.APIUserAbortError ||
    obterNomeErro(erro) === 'AbortError'
  );
}

export function mapearErroOpenAI(
  erro: unknown,
): FalhaMapeadaOpenAI {
  const status = obterStatusHttp(erro);
  if (status === 429) {
    return { falha: 'limite_atingido', recuperavel: true };
  }
  if (
    status === 408 ||
    status === 409 ||
    (status !== undefined && status >= 500)
  ) {
    return { falha: 'servico_indisponivel', recuperavel: true };
  }
  if (
    erro instanceof OpenAI.APIConnectionError ||
    obterNomeErro(erro) === 'APIConnectionError' ||
    obterNomeErro(erro) === 'APIConnectionTimeoutError'
  ) {
    return { falha: 'servico_indisponivel', recuperavel: true };
  }
  return { falha: 'erro_interno', recuperavel: false };
}
