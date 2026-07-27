import * as Calendar from 'expo-calendar';

async function pedirPermissao() {
  const { status } = await Calendar.requestCalendarPermissionsAsync();

  if (status !== 'granted') {
    throw new Error('Permissão da agenda negada.');
  }
}

async function obterCalendarios() {
  await pedirPermissao();

  return await Calendar.getCalendarsAsync(
    Calendar.EntityTypes.EVENT
  );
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

function interpretarDataHora(comando: string) {
  const texto = comando.toLowerCase();
  const data = new Date();

  if (texto.includes('amanhã') || texto.includes('amanha')) {
    data.setDate(data.getDate() + 1);
  }

  const horario = texto.match(
    /(?:das|às|as)?\s*(\d{1,2})(?::(\d{2}))?\s*h?/
  );

  if (horario) {
    const hora = Number(horario[1]);
    const minuto = horario[2] ? Number(horario[2]) : 0;

    data.setHours(hora, minuto, 0, 0);
  } else {
    data.setHours(data.getHours() + 1, 0, 0, 0);
  }

  return data;
}

function limparTitulo(comando: string) {
  return comando
    .replace(/agendar/gi, '')
    .replace(/cancelar/gi, '')
    .replace(/agendamento/gi, '')
    .replace(/compromisso/gi, '')
    .replace(/desmarcar/gi, '')
    .replace(/excluir/gi, '')
    .replace(/apagar/gi, '')
    .replace(/amanhã/gi, '')
    .replace(/amanha/gi, '')
    .replace(/hoje/gi, '')
    .replace(/das/gi, '')
    .replace(/às/gi, '')
    .replace(/\bas\b/gi, '')
    .replace(/de/gi, '')
    .replace(/\d{1,2}(:\d{2})?\s*h?/gi, '')
    .trim();
}

export async function listarEventosHoje() {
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
    const hora = new Date(evento.startDate).toLocaleTimeString(
      'pt-BR',
      {
        hour: '2-digit',
        minute: '2-digit',
      }
    );

    resposta += `${evento.title} às ${hora}. `;
  });

  return resposta;
}

export async function criarEventoNatural(comando: string) {
  try {
    const calendario = await obterCalendarioEditavel();

    const inicio = interpretarDataHora(comando);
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
    const horaTexto = inicio.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return `Evento ${titulo} agendado com sucesso para ${dataTexto} às ${horaTexto}.`;
  } catch (error) {
    console.log('Erro ao criar evento:', error);
    return 'Não consegui criar o evento na agenda.';
  }
}

export async function cancelarEventoPorHorario(comando: string) {
  try {
    const calendars = await obterCalendarios();

    const alvo = interpretarDataHora(comando);

    const inicioDia = new Date(alvo);
    inicioDia.setHours(0, 0, 0, 0);

    const fimDia = new Date(alvo);
    fimDia.setHours(23, 59, 59, 999);

    const eventos = await Calendar.getEventsAsync(
      calendars.map((cal) => cal.id),
      inicioDia,
      fimDia
    );

    const eventoEncontrado = eventos.find((evento) => {
      const inicioEvento = new Date(evento.startDate);

      return (
        inicioEvento.getHours() === alvo.getHours() &&
        inicioEvento.getMinutes() === alvo.getMinutes()
      );
    });

    if (!eventoEncontrado) {
      const lista = eventos
        .map((evento) => {
          const hora = new Date(evento.startDate).toLocaleTimeString(
            'pt-BR',
            {
              hour: '2-digit',
              minute: '2-digit',
            }
          );

          return `${evento.title} às ${hora}`;
        })
        .join(', ');

      return lista
        ? `Não encontrei compromisso exatamente nesse horário. Nesse dia encontrei: ${lista}.`
        : 'Não encontrei nenhum compromisso nesse dia.';
    }

    await Calendar.deleteEventAsync(eventoEncontrado.id);

    return `Compromisso ${eventoEncontrado.title} cancelado com sucesso.`;
  } catch (error) {
    console.log('Erro ao cancelar evento:', error);
    return 'Não consegui cancelar o compromisso.';
  }
}