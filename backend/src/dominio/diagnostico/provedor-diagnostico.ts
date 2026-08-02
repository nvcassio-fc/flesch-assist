import type { SolicitacaoDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';

import type { ResultadoInternoProvedorDiagnostico } from './resultado-interno-provedor-diagnostico';

export type ContextoProvedorDiagnostico = Readonly<{
  idCorrelacao: string;
  sinal: AbortSignal;
}>;

export interface ProvedorDiagnostico {
  /**
   * Fronteira atual de resultado único. Novos adaptadores não devem assumir que
   * o transporte será sempre não-streaming; uma evolução futura poderá adicionar
   * uma porta de eventos paralela sem quebrar este contrato.
   */
  analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    contexto: ContextoProvedorDiagnostico,
  ): Promise<ResultadoInternoProvedorDiagnostico>;
}
