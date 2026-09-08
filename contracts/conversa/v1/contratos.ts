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
  ferramentas?: readonly string[];
  resultadoFerramenta?: ResultadoFerramentaConversaV1;
}>;

export type ResultadoFerramentaConversaV1 = Readonly<{
  chamadaId: string;
  nome: string;
  sucesso: boolean;
  conteudo: unknown;
}>;

export type ChamadaFerramentaConversaV1 = Readonly<{
  id: string;
  nome: string;
  argumentos: Readonly<Record<string, unknown>>;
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
      tipo?: 'resposta';
      versao: typeof VERSAO_CONTRATO_CONVERSA_V1;
      conversaId: string;
      turnoId: string;
      mensagem: MensagemConversaV1;
      metadados: Readonly<{ idCorrelacao: string }>;
    }>
  | Readonly<{
      sucesso: true;
      tipo: 'chamar_ferramenta';
      versao: typeof VERSAO_CONTRATO_CONVERSA_V1;
      conversaId: string;
      turnoId: string;
      chamada: ChamadaFerramentaConversaV1;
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
