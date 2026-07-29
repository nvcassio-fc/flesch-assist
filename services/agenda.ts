import * as Calendar from 'expo-calendar';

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

export async function listarEventosHoje() {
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
      return 'Você não possui compromissos hoje.';
    }

    let resposta = 'Hoje você tem: ';

    eventos.forEach((evento) => {
      resposta += `${evento.title} às ${formatarHorario(evento.startDate)}. `;
    });

    return resposta;
  } catch (error) {
    console.log('Erro ao listar eventos:', error);
    return 'Não consegui acessar os compromissos da agenda.';
  }
}

export async function criarEventoNatural(comando: string) {
  try {
    const calendario = await obterCalendarioEditavel();
    const { data: inicio } = interpretarDataHora(comando);
    const fim = new Date(inicio);
    fim.setHours(fim.getHours() + 1);

    const titulo = limparTitulo(comando) || 'Compromisso';

    await Calendar.createEventAsync(calendario.id, {
      title: titulo,
      startDate: inicio,
      endDate: fim,
      timeZone: 'America/Sao_Paulo',
    });

    const dataTexto = inicio.toLocaleDateString('pt-BR');
    const horaTexto = formatarHorario(inicio);

    return `Evento ${titulo} agendado com sucesso para ${dataTexto} às ${horaTexto}.`;
  } catch (error) {
    console.log('Erro ao criar evento:', error);

    if (error instanceof Error && error.message === 'Horário inválido.') {
      return 'O horário informado é inválido. Use um horário entre 00:00 e 23:59.';
    }

    return 'Não consegui criar o evento na agenda.';
  }
}

export async function cancelarEventoPorHorario(comando: string) {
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

      return lista
        ? `Não encontrei compromisso exatamente nesse horário. Nesse dia encontrei: ${lista}.`
        : 'Não encontrei nenhum compromisso nesse dia.';
    }

    if (encontrados.length > 1) {
      cancelamentoPendente = {
        etapa: 'escolher',
        eventos: encontrados,
      };

      const opcoes = encontrados
        .map((evento, indice) => `${indice + 1}: ${evento.title}`)
        .join('; ');

      return `Encontrei mais de um compromisso nesse horário: ${opcoes}. Diga "opção" e o número do compromisso que deseja cancelar.`;
    }

    const evento = encontrados[0];
    cancelamentoPendente = {
      etapa: 'confirmar',
      evento,
    };

    return `Encontrei ${evento.title} às ${formatarHorario(evento.startDate)}. Confirma o cancelamento?`;
  } catch (error) {
    console.log('Erro ao preparar cancelamento:', error);

    if (error instanceof Error && error.message === 'Horário não informado.') {
      return 'Informe o horário do compromisso que deseja cancelar.';
    }

    if (error instanceof Error && error.message === 'Horário inválido.') {
      return 'O horário informado é inválido. Use um horário entre 00:00 e 23:59.';
    }

    return 'Não consegui consultar o compromisso para cancelamento.';
  }
}

export function selecionarEventoParaCancelamento(comando: string) {
  if (!cancelamentoPendente || cancelamentoPendente.etapa !== 'escolher') {
    return 'Não há uma lista de compromissos aguardando escolha.';
  }

  const correspondencia = comando.match(/\b(?:opção|opcao)\s*(\d+)\b/i);
  const opcao = correspondencia ? Number(correspondencia[1]) : Number.NaN;
  const evento = cancelamentoPendente.eventos[opcao - 1];

  if (!evento) {
    return 'Opção inválida. Informe o número de um dos compromissos apresentados.';
  }

  cancelamentoPendente = {
    etapa: 'confirmar',
    evento,
  };

  return `Você escolheu ${evento.title} às ${formatarHorario(evento.startDate)}. Confirma o cancelamento?`;
}

export async function confirmarCancelamento() {
  if (!cancelamentoPendente || cancelamentoPendente.etapa !== 'confirmar') {
    return 'Não há cancelamento aguardando confirmação.';
  }

  const { evento } = cancelamentoPendente;

  try {
    await Calendar.deleteEventAsync(evento.id);
    cancelamentoPendente = null;
    return `Compromisso ${evento.title} cancelado com sucesso.`;
  } catch (error) {
    console.log('Erro ao cancelar evento:', error);
    cancelamentoPendente = null;
    return 'Não consegui cancelar o compromisso.';
  }
}

export function desistirDoCancelamento() {
  if (!cancelamentoPendente) {
    return 'Não há cancelamento aguardando confirmação.';
  }

  cancelamentoPendente = null;
  return 'Cancelamento interrompido. Nenhum compromisso foi apagado.';
}

export function limparCancelamentoPendenteParaTestes() {
  cancelamentoPendente = null;
}
