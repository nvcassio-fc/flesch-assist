export const VERSAO_CONTRATO_REALTIME_V1 = '1.0' as const;

export const MODELO_REALTIME_V1 = 'gpt-realtime-2.1' as const;

export type CodigoErroSessaoRealtimeV1 =
  | 'SERVICO_INDISPONIVEL'
  | 'LIMITE_ATINGIDO'
  | 'TEMPO_LIMITE'
  | 'RESPOSTA_INVALIDA';

export type RespostaSessaoRealtimeV1 =
  | Readonly<{
      sucesso: true;
      versao: typeof VERSAO_CONTRATO_REALTIME_V1;
      clientSecret: string;
      expiresAt: number;
      model: typeof MODELO_REALTIME_V1;
      metadados: Readonly<{ idCorrelacao: string }>;
    }>
  | Readonly<{
      sucesso: false;
      versao: typeof VERSAO_CONTRATO_REALTIME_V1;
      erro: Readonly<{
        codigo: CodigoErroSessaoRealtimeV1;
        mensagem: string;
        podeTentarNovamente: boolean;
        idCorrelacao: string;
      }>;
    }>;
