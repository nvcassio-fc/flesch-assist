import type { Conversa } from '../../types/conversa/conversa';
import type { EstadoConversa } from '../../types/conversa/estado-conversa';
import type { MensagemConversa } from '../../types/conversa/mensagem-conversa';
import type { TurnoConversa } from '../../types/conversa/turno-conversa';
import type { EventoTurnoConversacional } from '../../types/conversa/evento-turno-conversacional';
import type { OrigemComando } from '../../types/ferramentas/contexto-global';
import type { RespostaAssistente } from '../../types/resposta-assistente';

let proximoId = 0;

function criarId(prefixo: string) {
  proximoId += 1;
  return `${prefixo}-${Date.now()}-${proximoId}`;
}

function atualizarConversa(conversa: Conversa, agora: string): Conversa {
  return Object.freeze({ ...conversa, atualizadaEm: agora });
}

export function criarEstadoConversa(
  respostaInicial: RespostaAssistente,
  agora = new Date().toISOString()
): EstadoConversa {
  const conversa = Object.freeze({
    id: criarId('conversa'),
    criadaEm: agora,
    atualizadaEm: agora,
  });
  const mensagem: MensagemConversa = Object.freeze({
    id: criarId('mensagem'),
    conversaId: conversa.id,
    papel: 'assistente',
    resposta: respostaInicial,
    criadaEm: agora,
  });

  return Object.freeze({
    conversa,
    mensagens: Object.freeze([mensagem]),
    turnos: Object.freeze([]),
    turnoAtivo: null,
    proximaGeracao: 1,
  });
}

export function iniciarTurno(
  estado: EstadoConversa,
  texto: string,
  origem: OrigemComando,
  agora = new Date().toISOString()
): EstadoConversa {
  if (estado.turnoAtivo) return estado;

  const turno: TurnoConversa = Object.freeze({
    id: criarId('turno'),
    conversaId: estado.conversa.id,
    origem,
    estado: 'processando',
    iniciadoEm: agora,
    geracao: estado.proximaGeracao,
  });
  const mensagem: MensagemConversa = Object.freeze({
    id: criarId('mensagem'),
    conversaId: estado.conversa.id,
    turnoId: turno.id,
    papel: 'usuario',
    texto,
    origem,
    criadaEm: agora,
  });

  return Object.freeze({
    conversa: atualizarConversa(estado.conversa, agora),
    mensagens: Object.freeze([...estado.mensagens, mensagem]),
    turnos: Object.freeze([...estado.turnos, turno]),
    turnoAtivo: turno,
    proximaGeracao: estado.proximaGeracao + 1,
  });
}

export function concluirTurno(
  estado: EstadoConversa,
  turnoId: string,
  geracao: number,
  resposta: RespostaAssistente,
  agora = new Date().toISOString(),
  eventos: readonly EventoTurnoConversacional[] = []
): EstadoConversa {
  const turno = estado.turnoAtivo;
  if (!turno || turno.id !== turnoId || turno.geracao !== geracao) {
    return estado;
  }
  const mensagem: MensagemConversa = Object.freeze({
    id: criarId('mensagem'),
    conversaId: estado.conversa.id,
    turnoId,
    papel: 'assistente',
    resposta,
    criadaEm: agora,
  });
  const turnoConcluido: TurnoConversa = Object.freeze({
    ...turno,
    estado: 'concluido',
    concluidoEm: agora,
    eventos: Object.freeze([...eventos]),
  });

  return Object.freeze({
    ...estado,
    conversa: atualizarConversa(estado.conversa, agora),
    mensagens: Object.freeze([...estado.mensagens, mensagem]),
    turnos: Object.freeze(
      estado.turnos.map((item) => (item.id === turnoId ? turnoConcluido : item))
    ),
    turnoAtivo: null,
  });
}

export function cancelarTurno(
  estado: EstadoConversa,
  turnoId: string,
  geracao: number,
  agora = new Date().toISOString()
): EstadoConversa {
  const turno = estado.turnoAtivo;
  if (!turno || turno.id !== turnoId || turno.geracao !== geracao) {
    return estado;
  }
  const turnoCancelado: TurnoConversa = Object.freeze({
    ...turno,
    estado: 'cancelado',
    concluidoEm: agora,
  });

  return Object.freeze({
    ...estado,
    conversa: atualizarConversa(estado.conversa, agora),
    turnos: Object.freeze(
      estado.turnos.map((item) => (item.id === turnoId ? turnoCancelado : item))
    ),
    turnoAtivo: null,
  });
}

export function adicionarRespostaDoSistema(
  estado: EstadoConversa,
  resposta: RespostaAssistente,
  agora = new Date().toISOString()
): EstadoConversa {
  const mensagem: MensagemConversa = Object.freeze({
    id: criarId('mensagem'),
    conversaId: estado.conversa.id,
    papel: 'assistente',
    resposta,
    criadaEm: agora,
  });
  return Object.freeze({
    ...estado,
    conversa: atualizarConversa(estado.conversa, agora),
    mensagens: Object.freeze([...estado.mensagens, mensagem]),
  });
}
