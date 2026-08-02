export const ROTA_HEALTH = '/health';
export const ROTA_READINESS = '/ready';
export const ROTA_ANALISE_DIAGNOSTICO_V1 =
  '/v1/diagnosticos/analisar';
export const LIMITE_CORPO_DIAGNOSTICO_PADRAO_BYTES = 32 * 1_024;

export type ConfiguracaoHttpBackend = Readonly<{
  limiteCorpoDiagnosticoBytes?: number;
}>;

export function normalizarConfiguracaoHttp(
  configuracao: ConfiguracaoHttpBackend = {},
) {
  const limite =
    configuracao.limiteCorpoDiagnosticoBytes ??
    LIMITE_CORPO_DIAGNOSTICO_PADRAO_BYTES;
  if (!Number.isInteger(limite) || limite <= 0) {
    throw new Error(
      'limiteCorpoDiagnosticoBytes deve ser um inteiro positivo.',
    );
  }
  return { limiteCorpoDiagnosticoBytes: limite } as const;
}
