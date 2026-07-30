import type { ValorJson } from './valor-json';
import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from './solicitacao-diagnostico';

export type EstadoDiagnosticoV1 =
  | 'precisa_informacao'
  | 'triagem'
  | 'risco'
  | 'nao_suportado';

export type NivelConfiancaDiagnosticoV1 = 'baixo' | 'medio';

export type HipoteseDiagnosticoV1 = Readonly<{
  titulo: string;
  explicacao: string;
  nivelConfianca: NivelConfiancaDiagnosticoV1;
  evidencias?: readonly string[];
}>;

export type VerificacaoSeguraV1 = Readonly<{
  titulo: string;
  instrucoes: readonly string[];
  requerProfissional: boolean;
}>;

export type SeveridadeAlertaDiagnosticoV1 =
  | 'informativo'
  | 'atencao'
  | 'critico';

export type AlertaDiagnosticoV1 = Readonly<{
  severidade: SeveridadeAlertaDiagnosticoV1;
  mensagem: string;
  interromperUsoVeiculo: boolean;
}>;

export type MetadadosDiagnosticoV1 = Readonly<{
  idCorrelacao?: string;
  geradoEm?: string;
  duracaoMs?: number;
  versaoPoliticaSeguranca?: string;
  extensoes?: Readonly<Record<string, ValorJson>>;
}>;

export type ResultadoDiagnosticoV1 = Readonly<{
  versao: typeof VERSAO_CONTRATO_DIAGNOSTICO_V1;
  estado: EstadoDiagnosticoV1;
  resumo: string;
  sintomas: readonly string[];
  hipoteses: readonly HipoteseDiagnosticoV1[];
  perguntasComplementares: readonly string[];
  verificacoesSeguras: readonly VerificacaoSeguraV1[];
  alertas: readonly AlertaDiagnosticoV1[];
  textoFalado: string;
  metadados?: MetadadosDiagnosticoV1;
}>;
