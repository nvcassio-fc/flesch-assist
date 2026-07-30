import type {
  RespostaPortaDiagnosticoV1,
  SolicitacaoDiagnosticoV1,
} from '../../contracts/diagnostico/v1';

export interface PortaDiagnostico {
  analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    opcoes?: Readonly<{
      sinal?: AbortSignal;
    }>,
  ): Promise<RespostaPortaDiagnosticoV1>;
}
