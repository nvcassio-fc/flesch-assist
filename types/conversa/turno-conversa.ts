import type { OrigemComando } from '../ferramentas/contexto-global';
import type { ConversaId } from './conversa';
import type { EventoTurnoConversacional } from './evento-turno-conversacional';

export type TurnoId = string;
export type EstadoTurnoConversa =
  | 'processando'
  | 'concluido'
  | 'cancelado'
  | 'falhou';

export type TurnoConversa = Readonly<{
  id: TurnoId;
  conversaId: ConversaId;
  origem: OrigemComando;
  estado: EstadoTurnoConversa;
  iniciadoEm: string;
  concluidoEm?: string;
  eventos?: readonly EventoTurnoConversacional[];
  geracao: number;
}>;
