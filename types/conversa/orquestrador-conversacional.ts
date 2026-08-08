import type { ContextoGlobal } from '../ferramentas/contexto-global';
import type { DefinicaoFerramentaOrquestrador } from '../ferramentas/definicao-ferramenta-orquestrador';
import type { RespostaAssistente } from '../resposta-assistente';

export type ChamadaFerramentaOrquestrada = Readonly<{
  id: string;
  nome: string;
  argumentos: Readonly<Record<string, unknown>>;
}>;

export type ResultadoFerramentaOrquestrada = Readonly<{
  chamadaId: string;
  nome: string;
  sucesso: boolean;
  resposta: RespostaAssistente;
}>;

export type DecisaoOrquestradorConversacional =
  | Readonly<{
      tipo: 'chamar_ferramenta';
      chamada: ChamadaFerramentaOrquestrada;
    }>
  | Readonly<{
      tipo: 'responder';
      resposta: RespostaAssistente;
    }>;

export type EntradaOrquestradorConversacional = Readonly<{
  contexto: ContextoGlobal;
  ferramentas: readonly DefinicaoFerramentaOrquestrador[];
  resultados: readonly ResultadoFerramentaOrquestrada[];
}>;

export interface OrquestradorConversacional {
  decidir(
    entrada: EntradaOrquestradorConversacional
  ): Promise<DecisaoOrquestradorConversacional>;
}
