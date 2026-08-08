import type { MensagemContextoConversacional } from './orquestrador-conversacional';

export type ConversaArmazenada = Readonly<{
  revisao: number;
  mensagens: readonly MensagemContextoConversacional[];
}>;

export interface RepositorioConversas {
  obter(chave: string): ConversaArmazenada;
  salvarTurno(
    chave: string,
    revisaoEsperada: number,
    usuario: MensagemContextoConversacional,
    assistente: MensagemContextoConversacional,
  ): boolean;
}
