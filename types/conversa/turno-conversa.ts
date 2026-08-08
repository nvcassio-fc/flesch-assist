import type { OrigemComando } from '../ferramentas/contexto-global';
import type { ConversaId } from './conversa';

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
  geracao: number;
}>;
