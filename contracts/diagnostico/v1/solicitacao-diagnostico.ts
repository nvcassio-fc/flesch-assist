export const VERSAO_CONTRATO_DIAGNOSTICO_V1 = '1.0' as const;

export type OrigemDiagnosticoV1 = 'texto' | 'voz';

export type ContextoSolicitacaoDiagnosticoV1 = Readonly<{
  idioma: 'pt-BR';
  agora: string;
  origem: OrigemDiagnosticoV1;
}>;

export type VeiculoDiagnosticoV1 = Readonly<{
  marca?: string;
  modelo?: string;
  ano?: number;
  motorizacao?: string;
}>;

export type SolicitacaoDiagnosticoV1 = Readonly<{
  versao: typeof VERSAO_CONTRATO_DIAGNOSTICO_V1;
  sessaoId: string;
  execucaoId: string;
  pergunta: string;
  contexto: ContextoSolicitacaoDiagnosticoV1;
  veiculo?: VeiculoDiagnosticoV1;
}>;
