import type { SolicitacaoDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';

import type { ResultadoInternoProvedorDiagnostico } from './resultado-interno-provedor-diagnostico';

export type ContextoProvedorDiagnostico = Readonly<{
  idCorrelacao: string;
  sinal: AbortSignal;
}>;

export interface ProvedorDiagnostico {
  analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    contexto: ContextoProvedorDiagnostico,
  ): Promise<ResultadoInternoProvedorDiagnostico>;
}
