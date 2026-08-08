import type { Conversa } from './conversa';
import type { MensagemConversa } from './mensagem-conversa';
import type { TurnoConversa } from './turno-conversa';

export type EstadoConversa = Readonly<{
  conversa: Conversa;
  mensagens: readonly MensagemConversa[];
  turnos: readonly TurnoConversa[];
  turnoAtivo: TurnoConversa | null;
  proximaGeracao: number;
}>;
