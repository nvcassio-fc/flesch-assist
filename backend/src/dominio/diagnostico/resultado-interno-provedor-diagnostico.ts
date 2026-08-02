import type {
  AlertaDiagnosticoV1,
  EstadoDiagnosticoV1,
  HipoteseDiagnosticoV1,
  VerificacaoSeguraV1,
} from '@flesch/contracts/diagnostico/v1';

export type MetadadosInternosProvedorDiagnostico = Readonly<{
  duracaoMs?: number;
  tentativa?: number;
  tokensEntrada?: number;
  tokensSaida?: number;
  tokensTotal?: number;
}>;

export type ConteudoDiagnosticoInterno = Readonly<{
  estado: EstadoDiagnosticoV1;
  resumo: string;
  sintomas: readonly string[];
  hipoteses: readonly HipoteseDiagnosticoV1[];
  perguntasComplementares: readonly string[];
  verificacoesSeguras: readonly VerificacaoSeguraV1[];
  alertas: readonly AlertaDiagnosticoV1[];
  textoFalado: string;
}>;

export type FalhaInternaProvedorDiagnostico =
  | 'servico_indisponivel'
  | 'limite_atingido'
  | 'resposta_invalida'
  | 'erro_interno';

export type ResultadoInternoProvedorDiagnostico =
  | Readonly<{
      tipo: 'resultado';
      conteudo: ConteudoDiagnosticoInterno;
      metadados?: MetadadosInternosProvedorDiagnostico;
    }>
  | Readonly<{
      tipo: 'falha';
      falha: FalhaInternaProvedorDiagnostico;
      recuperavel: boolean;
      metadados?: MetadadosInternosProvedorDiagnostico;
    }>;
