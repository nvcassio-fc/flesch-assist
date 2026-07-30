import * as Calendar from 'expo-calendar';

import { ItemAgenda, ResultadoAgenda } from '../types/resultado-agenda';

type EventoCancelamento = {
  id: string;
  title: string;
  startDate: string | Date;
};

type CancelamentoPendente =
  | {
      etapa: 'escolher';
      eventos: EventoCancelamento[];
    }
  | {
      etapa: 'confirmar';
      evento: EventoCancelamento;
    };

type OpcoesInterpretacao = {
  exigirHorario?: boolean;
  agora?: Date;
};

export type DataHoraInterpretada = {
  data: Date;
  horarioInformado: boolean;
};

let cancelamentoPendente: CancelamentoPendente | null = null;

async function pedirPermissao() {
  const { status } = await Calendar.requestCalendarPermissionsAsync();

  if (status !== 'granted') {
    throw new Error('Permissão da agenda negada.');
  }
}

async function obterCalendarios() {
  await pedirPermissao();

  return Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
}

async function obterCalendariosEditaveis() {
  const calendars = await obterCalendarios();

  return calendars.filter((cal) => cal.allowsModifications);
}

async function obterCalendarioEditavel() {
  const calendars = await obterCalendariosEditaveis();
  const editavel = calendars[0];

  if (!editavel) {
    throw new Error('Nenhuma agenda editável encontrada.');
  }

  return editavel;
}

function extrairHorario(texto: string) {
  const padraoComDoisPontos = texto.match(/(?:^|\s)(\d{1,2}):(\d{2})(?=\s|$)/);
  const padraoComHora = texto.match(
    /(?:^|\s)(?:às|as|das)\s*(\d{1,2})(?::(\d{2}))?\s*h?(?=\s|$)|(?:^|\s)(\d{1,2})(?::(\d{2}))?\s*h\b/
  );
  const correspondencia = padraoComDoisPontos ?? padraoComHora;

  if (!correspondencia) {
    return null;
  }

  const hora = Number(correspondencia[1] ?? correspondencia[3]);
  const minuto = Number(correspondencia[2] ?? correspondencia[4] ?? 0);

  if (
    !Number.isInteger(hora) ||
    !Number.isInteger(minuto) ||
    hora < 0 ||
    hora > 23 ||
    minuto < 0 ||
    minuto > 59
  ) {
    throw new Error('Horário inválido.');
  }

  return { hora, minuto };
}

export function interpretarDataHora(
  comando: string,
  opcoes: OpcoesInterpretacao = {}
): DataHoraInterpretada {
  const texto = comando.toLowerCase();
  const data = new Date(opcoes.agora ?? new Date());

  if (texto.includes('amanhã') || texto.includes('amanha')) {
    data.setDate(data.getDate() + 1);
  }

  const horario = extrairHorario(texto);

  if (horario) {
    data.setHours(horario.hora, horario.minuto, 0, 0);
    return { data, horarioInformado: true };
  }

  if (opcoes.exigirHorario) {
    throw new Error('Horário não informado.');
  }

  data.setHours(data.getHours() + 1, 0, 0, 0);
  return { data, horarioInformado: false };
}

export function limparTitulo(comando: string) {
  return comando
    .replace(/(?:^|\s)\d{1,2}:\d{2}(?=\s|$)/g, ' ')
    .replace(
      /(?:\bàs\b|\bas\b|\bdas\b)\s*\d{1,2}(?::\d{2})?\s*h?\b|(?:^|\s)\d{1,2}(?::\d{2})?\s*h\b/gi,
      ' '
    )
    .replace(
      /(^|\s)(agendar|cancelar|agendamento|compromisso|desmarcar|excluir|apagar|amanhã|amanha|hoje|das|às|as|de)(?=\s|$)/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function formatarHorario(data: string | Date) {
  return new Date(data).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function serializarInicio(data: string | Date) {
  if (
    typeof data === 'string' &&
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(data)
  ) {
    return data;
  }

  return new Date(data).toISOString();
}

function criarItemAgenda(evento: EventoCancelamento): ItemAgenda {
  return {
    id: evento.id,
    titulo: evento.title,
    inicio: serializarInicio(evento.startDate),
    horario: formatarHorario(evento.startDate),
  };
}

async function executarListagemEventosHoje(): Promise<ResultadoAgenda> {
  try {
    const calendars = await obterCalendarios();
    const inicio = new Date();
    inicio.setHours(0, 0, 0, 0);

    const fim = new Date();
    fim.setHours(23, 59, 59, 999);

    const eventos = await Calendar.getEventsAsync(
      calendars.map((cal) => cal.id),
      inicio,
      fim
    );

    if (eventos.length === 0) {
      return {
        operacao: 'listar',
        estado: 'vazio',
        titulo: 'Agenda de hoje',
        eventos: [],
        texto: 'Você não possui compromissos hoje.',
      };
    }

    let resposta = 'Hoje você tem: ';

    eventos.forEach((evento) => {
      resposta += `${evento.title} às ${formatarHorario(evento.startDate)}. `;
    });

    return {
      operacao: 'listar',
      estado: 'sucesso',
      titulo: 'Agenda de hoje',
      eventos: eventos.map(criarItemAgenda),
      texto: resposta,
    };
  } catch (error) {
    console.log('Erro ao listar eventos:', error);
    return {
      operacao: 'listar',
      estado: 'erro',
      eventos: [],
      texto: 'Não consegui acessar os compromissos da agenda.',
    };
  }
}

export function listarEventosHojeEstruturado() {
  return executarListagemEventosHoje();
}

export async function listarEventosHoje() {
  return (await executarListagemEventosHoje()).texto;
}

async function executarCriacaoEventoNatural(
  comando: string
): Promise<ResultadoAgenda> {
  try {
    const calendario = await obterCalendarioEditavel();
    const { data: inicio } = interpretarDataHora(comando);
    const fim = new Date(inicio);
    fim.setHours(fim.getHours() + 1);

    const titulo = limparTitulo(comando) || 'Compromisso';

    const id = await Calendar.createEventAsync(calendario.id, {
      title: titulo,
      startDate: inicio,
      endDate: fim,
      timeZone: 'America/Sao_Paulo',
    });

    const dataTexto = inicio.toLocaleDateString('pt-BR');
    const horaTexto = formatarHorario(inicio);

    return {
      operacao: 'criar',
      estado: 'sucesso',
      titulo: 'Compromisso criado',
      eventos: [
        criarItemAgenda({
          id,
          title: titulo,
          startDate: inicio,
        }),
      ],
      texto: `Evento ${titulo} agendado com sucesso para ${dataTexto} às ${horaTexto}.`,
    };
  } catch (error) {
    console.log('Erro ao criar evento:', error);

    if (error instanceof Error && error.message === 'Horário inválido.') {
      return {
        operacao: 'criar',
        estado: 'entrada_invalida',
        eventos: [],
        texto: 'O horário informado é inválido. Use um horário entre 00:00 e 23:59.',
      };
    }

    return {
      operacao: 'criar',
      estado: 'erro',
      eventos: [],
      texto: 'Não consegui criar o evento na agenda.',
    };
  }
}

export function criarEventoNaturalEstruturado(comando: string) {
  return executarCriacaoEventoNatural(comando);
}

export async function criarEventoNatural(comando: string) {
  return (await executarCriacaoEventoNatural(comando)).texto;
}

async function executarPreparacaoCancelamento(
  comando: string
): Promise<ResultadoAgenda> {
  cancelamentoPendente = null;

  try {
    const calendars = await obterCalendarios();
    const { data: alvo } = interpretarDataHora(comando, {
      exigirHorario: true,
    });

    const inicioDia = new Date(alvo);
    inicioDia.setHours(0, 0, 0, 0);

    const fimDia = new Date(alvo);
    fimDia.setHours(23, 59, 59, 999);

    const eventos = await Calendar.getEventsAsync(
      calendars.map((cal) => cal.id),
      inicioDia,
      fimDia
    );

    const encontrados = eventos.filter((evento) => {
      const inicioEvento = new Date(evento.startDate);

      return (
        inicioEvento.getHours() === alvo.getHours() &&
        inicioEvento.getMinutes() === alvo.getMinutes()
      );
    });

    if (encontrados.length === 0) {
      const lista = eventos
        .map(
          (evento) =>
            `${evento.title} às ${formatarHorario(evento.startDate)}`
        )
        .join(', ');

      return {
        operacao: 'preparar_cancelamento',
        estado: 'nao_encontrado',
        titulo: `Nenhum compromisso às ${formatarHorario(alvo)}`,
        eventos: eventos.map(criarItemAgenda),
        texto: lista
          ? `Não encontrei compromisso exatamente nesse horário. Nesse dia encontrei: ${lista}.`
          : 'Não encontrei nenhum compromisso nesse dia.',
      };
    }

    if (encontrados.length > 1) {
      cancelamentoPendente = {
        etapa: 'escolher',
        eventos: encontrados,
      };

      const opcoes = encontrados
        .map((evento, indice) => `${indice + 1}: ${evento.title}`)
        .join('; ');

      return {
        operacao: 'preparar_cancelamento',
        estado: 'selecao',
        titulo: 'Escolha o compromisso',
        eventos: encontrados.map(criarItemAgenda),
        texto: `Encontrei mais de um compromisso nesse horário: ${opcoes}. Diga "opção" e o número do compromisso que deseja cancelar.`,
      };
    }

    const evento = encontrados[0];
    cancelamentoPendente = {
      etapa: 'confirmar',
      evento,
    };

    return {
      operacao: 'preparar_cancelamento',
      estado: 'confirmacao',
      titulo: 'Confirmar cancelamento?',
      eventos: [criarItemAgenda(evento)],
      texto: `Encontrei ${evento.title} às ${formatarHorario(evento.startDate)}. Confirma o cancelamento?`,
    };
  } catch (error) {
    console.log('Erro ao preparar cancelamento:', error);

    if (error instanceof Error && error.message === 'Horário não informado.') {
      return {
        operacao: 'preparar_cancelamento',
        estado: 'entrada_invalida',
        eventos: [],
        texto: 'Informe o horário do compromisso que deseja cancelar.',
      };
    }

    if (error instanceof Error && error.message === 'Horário inválido.') {
      return {
        operacao: 'preparar_cancelamento',
        estado: 'entrada_invalida',
        eventos: [],
        texto: 'O horário informado é inválido. Use um horário entre 00:00 e 23:59.',
      };
    }

    return {
      operacao: 'preparar_cancelamento',
      estado: 'erro',
      eventos: [],
      texto: 'Não consegui consultar o compromisso para cancelamento.',
    };
  }
}

export function cancelarEventoPorHorarioEstruturado(comando: string) {
  return executarPreparacaoCancelamento(comando);
}

export async function cancelarEventoPorHorario(comando: string) {
  return (await executarPreparacaoCancelamento(comando)).texto;
}

function executarSelecaoEventoParaCancelamento(
  comando: string
): ResultadoAgenda {
  if (!cancelamentoPendente || cancelamentoPendente.etapa !== 'escolher') {
    return {
      operacao: 'selecionar_cancelamento',
      estado: 'sem_pendencia',
      eventos: [],
      texto: 'Não há uma lista de compromissos aguardando escolha.',
    };
  }

  const correspondencia = comando.match(/\b(?:opção|opcao)\s*(\d+)\b/i);
  const opcao = correspondencia ? Number(correspondencia[1]) : Number.NaN;
  const evento = cancelamentoPendente.eventos[opcao - 1];

  if (!evento) {
    return {
      operacao: 'selecionar_cancelamento',
      estado: 'opcao_invalida',
      titulo: 'Escolha o compromisso',
      eventos: cancelamentoPendente.eventos.map(criarItemAgenda),
      texto: 'Opção inválida. Informe o número de um dos compromissos apresentados.',
    };
  }

  cancelamentoPendente = {
    etapa: 'confirmar',
    evento,
  };

  return {
    operacao: 'selecionar_cancelamento',
    estado: 'confirmacao',
    titulo: 'Confirmar cancelamento?',
    eventos: [criarItemAgenda(evento)],
    texto: `Você escolheu ${evento.title} às ${formatarHorario(evento.startDate)}. Confirma o cancelamento?`,
  };
}

export function selecionarEventoParaCancelamentoEstruturado(comando: string) {
  return executarSelecaoEventoParaCancelamento(comando);
}

export function selecionarEventoParaCancelamento(comando: string) {
  return executarSelecaoEventoParaCancelamento(comando).texto;
}

async function executarConfirmacaoCancelamento(): Promise<ResultadoAgenda> {
  if (!cancelamentoPendente || cancelamentoPendente.etapa !== 'confirmar') {
    return {
      operacao: 'confirmar_cancelamento',
      estado: 'sem_pendencia',
      eventos: [],
      texto: 'Não há cancelamento aguardando confirmação.',
    };
  }

  const { evento } = cancelamentoPendente;

  try {
    await Calendar.deleteEventAsync(evento.id);
    cancelamentoPendente = null;
    return {
      operacao: 'confirmar_cancelamento',
      estado: 'sucesso',
      titulo: 'Compromisso cancelado',
      eventos: [criarItemAgenda(evento)],
      texto: `Compromisso ${evento.title} cancelado com sucesso.`,
    };
  } catch (error) {
    console.log('Erro ao cancelar evento:', error);
    cancelamentoPendente = null;
    return {
      operacao: 'confirmar_cancelamento',
      estado: 'erro',
      eventos: [],
      texto: 'Não consegui cancelar o compromisso.',
    };
  }
}

export function confirmarCancelamentoEstruturado() {
  return executarConfirmacaoCancelamento();
}

export async function confirmarCancelamento() {
  return (await executarConfirmacaoCancelamento()).texto;
}

function executarDesistenciaCancelamento(): ResultadoAgenda {
  if (!cancelamentoPendente) {
    return {
      operacao: 'desistir_cancelamento',
      estado: 'sem_pendencia',
      eventos: [],
      texto: 'Não há cancelamento aguardando confirmação.',
    };
  }

  cancelamentoPendente = null;
  return {
    operacao: 'desistir_cancelamento',
    estado: 'sucesso',
    titulo: 'Cancelamento interrompido',
    eventos: [],
    texto: 'Cancelamento interrompido. Nenhum compromisso foi apagado.',
  };
}

export function desistirDoCancelamentoEstruturado() {
  return executarDesistenciaCancelamento();
}

export function desistirDoCancelamento() {
  return executarDesistenciaCancelamento().texto;
}

export function limparCancelamentoPendenteParaTestes() {
  cancelamentoPendente = null;
}
