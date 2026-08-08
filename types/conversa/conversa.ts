export type ConversaId = string;

export type Conversa = Readonly<{
  id: ConversaId;
  criadaEm: string;
  atualizadaEm: string;
}>;
