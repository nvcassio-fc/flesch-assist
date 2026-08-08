export const VERSAO_CONTRATO_CONVERSA_V1 = '1.0' as const;

export type PapelMensagemConversaV1 = 'usuario' | 'assistente';

export type MensagemConversaV1 = Readonly<{
  id: string;
  papel: PapelMensagemConversaV1;
  texto: string;
  criadaEm: string;
}>;

export type SolicitacaoConversaV1 = Readonly<{
  versao: typeof VERSAO_CONTRATO_CONVERSA_V1;
  conversaId: string;
  turnoId: string;
  mensagem: string;
}>;

export type CodigoErroConversaV1 =
  | 'REQUISICAO_INVALIDA'
  | 'SERVICO_INDISPONIVEL'
  | 'LIMITE_ATINGIDO'
  | 'HISTORICO_EXCEDIDO'
  | 'TEMPO_LIMITE'
  | 'CONFLITO_CONVERSA'
  | 'ERRO_INTERNO';

export type RespostaConversaV1 =
  | Readonly<{
      sucesso: true;
      versao: typeof VERSAO_CONTRATO_CONVERSA_V1;
      conversaId: string;
      turnoId: string;
      mensagem: MensagemConversaV1;
      metadados: Readonly<{ idCorrelacao: string }>;
    }>
  | Readonly<{
      sucesso: false;
      versao: typeof VERSAO_CONTRATO_CONVERSA_V1;
      erro: Readonly<{
        codigo: CodigoErroConversaV1;
        mensagem: string;
        podeTentarNovamente: boolean;
        idCorrelacao: string;
      }>;
    }>;
