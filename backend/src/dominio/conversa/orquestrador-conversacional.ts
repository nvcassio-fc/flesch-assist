export type MensagemContextoConversacional = Readonly<{
  papel: 'usuario' | 'assistente';
  texto: string;
}>;

export type RespostaFinalOrquestracaoConversacional = Readonly<{
  texto: string;
  tokensEntrada?: number;
  tokensSaida?: number;
  tokensTotal?: number;
}>;

export type ResultadoOrquestracaoConversacional =
  | RespostaFinalOrquestracaoConversacional
  | Readonly<{
      chamada: ChamadaFerramentaConversaV1;
      concluir(
        resultado: ResultadoFerramentaConversaV1,
        sinal: AbortSignal,
      ): Promise<RespostaFinalOrquestracaoConversacional>;
    }>;

export interface OrquestradorConversacional {
  responder(entrada: Readonly<{
    mensagens: readonly MensagemContextoConversacional[];
    ferramentas: readonly DefinicaoFerramentaConversaV1[];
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
import type {
  ChamadaFerramentaConversaV1,
  DefinicaoFerramentaConversaV1,
  ResultadoFerramentaConversaV1,
} from '@flesch/contracts/conversa/v1';
