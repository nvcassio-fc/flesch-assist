import type {
  ChamadaFerramentaOrquestrada,
  ResultadoFerramentaOrquestrada,
} from './orquestrador-conversacional';
import type { RespostaAssistente } from '../resposta-assistente';

export type EventoTurnoConversacional =
  | Readonly<{
      tipo: 'ferramenta_solicitada';
      chamada: ChamadaFerramentaOrquestrada;
    }>
  | Readonly<{
      tipo: 'ferramenta_concluida';
      resultado: ResultadoFerramentaOrquestrada;
    }>
  | Readonly<{
      tipo: 'resposta_concluida';
      resposta: RespostaAssistente;
    }>;

export type ResultadoTurnoConversacional = Readonly<{
  resposta: RespostaAssistente;
  eventos: readonly EventoTurnoConversacional[];
}>;
