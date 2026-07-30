import type { ResultadoDiagnosticoV1 } from './resultado-diagnostico';
import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from './solicitacao-diagnostico';

export type CodigoErroDiagnosticoV1 =
  | 'REQUISICAO_INVALIDA'
  | 'SERVICO_INDISPONIVEL'
  | 'TEMPO_LIMITE'
  | 'LIMITE_ATINGIDO'
  | 'RESPOSTA_INVALIDA'
  | 'CANCELADO'
  | 'ERRO_INTERNO';

export type ErroDiagnosticoV1 = Readonly<{
  versao: typeof VERSAO_CONTRATO_DIAGNOSTICO_V1;
  codigo: CodigoErroDiagnosticoV1;
  mensagem: string;
  podeTentarNovamente: boolean;
  idCorrelacao?: string;
}>;

export type RespostaPortaDiagnosticoV1 =
  | Readonly<{
      sucesso: true;
      resultado: ResultadoDiagnosticoV1;
    }>
  | Readonly<{
      sucesso: false;
      erro: ErroDiagnosticoV1;
    }>;
