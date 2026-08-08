export type MensagemContextoConversacional = Readonly<{
  papel: 'usuario' | 'assistente';
  texto: string;
}>;

export type ResultadoOrquestracaoConversacional = Readonly<{
  texto: string;
  tokensEntrada?: number;
  tokensSaida?: number;
  tokensTotal?: number;
}>;

export interface OrquestradorConversacional {
  responder(entrada: Readonly<{
    mensagens: readonly MensagemContextoConversacional[];
    clienteId: string;
    sinal: AbortSignal;
  }>): Promise<ResultadoOrquestracaoConversacional>;
}

export class OrquestradorConversacionalIndisponivel implements OrquestradorConversacional {
  readonly disponivel = false;

  async responder(): Promise<never> {
    throw new Error('Orquestrador conversacional indisponivel.');
  }
}
