import type { OrigemComando } from '../ferramentas/contexto-global';
import type { RespostaAssistente } from '../resposta-assistente';
import type { ConversaId } from './conversa';
import type { TurnoId } from './turno-conversa';

type MensagemBase = Readonly<{
  id: string;
  conversaId: ConversaId;
  criadaEm: string;
  turnoId?: TurnoId;
}>;

export type MensagemUsuario = MensagemBase &
  Readonly<{
    papel: 'usuario';
    texto: string;
    origem: OrigemComando;
  }>;

export type MensagemAssistente = MensagemBase &
  Readonly<{
    papel: 'assistente';
    resposta: RespostaAssistente;
  }>;

export type MensagemConversa = MensagemUsuario | MensagemAssistente;
