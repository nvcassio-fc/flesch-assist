import { RespostaAgenda } from '../../types/resposta-assistente';
import {
  ItemAgenda,
  ResultadoAgenda,
} from '../../types/resultado-agenda';

const NUMEROS_POR_EXTENSO = [
  'zero',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
];

function numeroFalado(numero: number) {
  return NUMEROS_POR_EXTENSO[numero] ?? String(numero);
}

function formatarHorarioFalado(horario: string) {
  const [horaTexto, minutoTexto] = horario.split(':');
  const hora = Number(horaTexto);
  const minuto = Number(minutoTexto);

  if (!Number.isInteger(hora) || !Number.isInteger(minuto)) {
    return horario;
  }

  if (hora === 0 && minuto === 0) {
    return 'meia-noite';
  }

  if (hora === 12 && minuto === 0) {
    return 'meio-dia';
  }

  const horaDoze = hora % 12 || 12;
  const horas = [
    '',
    'uma',
    'duas',
    'três',
    'quatro',
    'cinco',
    'seis',
    'sete',
    'oito',
    'nove',
    'dez',
    'onze',
    'doze',
  ];
  const periodo =
    hora < 12 ? 'da manhã' : hora < 18 ? 'da tarde' : 'da noite';
  const parteMinutos =
    minuto === 0
      ? ''
      : minuto === 15
        ? ' e quinze'
        : minuto === 30
          ? ' e meia'
          : minuto === 45
            ? ' e quarenta e cinco'
            : ` e ${minuto} minutos`;

  return `${horas[horaDoze]}${parteMinutos} ${periodo}`;
}

function formatarDataFalada(inicio: string) {
  return new Date(inicio).toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
  });
}

function primeiroEvento(resultado: ResultadoAgenda): ItemAgenda | undefined {
  return resultado.eventos[0];
}

function criarTextoFalado(resultado: ResultadoAgenda): string {
  const evento = primeiroEvento(resultado);

  switch (resultado.operacao) {
    case 'listar':
      switch (resultado.estado) {
        case 'vazio':
          return 'Você não tem compromissos hoje.';
        case 'sucesso':
          if (resultado.eventos.length === 1 && evento) {
            return `Você tem um compromisso hoje: ${evento.titulo}, às ${formatarHorarioFalado(evento.horario)}.`;
          }

          return `Você tem ${numeroFalado(resultado.eventos.length)} compromissos hoje. Mostrei os detalhes na tela.`;
        case 'erro':
          return 'Não consegui acessar sua agenda.';
        default:
          return 'Não consegui consultar sua agenda.';
      }

    case 'criar':
      switch (resultado.estado) {
        case 'sucesso':
          if (!evento) {
            return 'Compromisso criado.';
          }

          return `Agendei ${evento.titulo} para ${formatarDataFalada(evento.inicio)}, às ${formatarHorarioFalado(evento.horario)}.`;
        case 'entrada_invalida':
          return 'Esse horário não é válido. Informe um horário entre zero e vinte e três horas e cinquenta e nove minutos.';
        case 'erro':
          return 'Não consegui criar o compromisso.';
        default:
          return 'Não consegui criar o compromisso.';
      }

    case 'preparar_cancelamento':
      switch (resultado.estado) {
        case 'nao_encontrado':
          return resultado.eventos.length > 0
            ? 'Não encontrei compromisso nesse horário. Mostrei os outros compromissos na tela.'
            : 'Não encontrei nenhum compromisso nesse dia.';
        case 'selecao':
          return `Encontrei ${numeroFalado(resultado.eventos.length)} compromissos nesse horário. Veja as opções na tela e diga o número desejado.`;
        case 'confirmacao':
          return evento
            ? `Encontrei ${evento.titulo} das ${formatarHorarioFalado(evento.horario)}. Confirma o cancelamento?`
            : 'Encontrei o compromisso. Confirma o cancelamento?';
        case 'entrada_invalida':
          return 'Não consegui identificar um horário válido. Diga o horário do compromisso que você deseja cancelar.';
        case 'erro':
          return 'Não consegui consultar esse compromisso.';
        default:
          return 'Não consegui preparar o cancelamento.';
      }

    case 'selecionar_cancelamento':
      switch (resultado.estado) {
        case 'sem_pendencia':
          return 'Não há compromissos aguardando sua escolha.';
        case 'opcao_invalida':
          return 'Essa opção não é válida. Diga um dos números mostrados na tela.';
        case 'confirmacao':
          return evento
            ? `Você escolheu ${evento.titulo} das ${formatarHorarioFalado(evento.horario)}. Confirma o cancelamento?`
            : 'Confirma o cancelamento do compromisso escolhido?';
        default:
          return 'Não consegui selecionar esse compromisso.';
      }

    case 'confirmar_cancelamento':
      switch (resultado.estado) {
        case 'sem_pendencia':
          return 'Não há cancelamento aguardando confirmação.';
        case 'sucesso':
          return evento
            ? `Cancelei o compromisso ${evento.titulo}.`
            : 'Compromisso cancelado.';
        case 'erro':
          return 'Não consegui cancelar o compromisso.';
        default:
          return 'Não consegui confirmar o cancelamento.';
      }

    case 'desistir_cancelamento':
      switch (resultado.estado) {
        case 'sem_pendencia':
          return 'Não há cancelamento em andamento.';
        case 'sucesso':
          return 'Tudo bem. Não cancelei nenhum compromisso.';
        default:
          return 'Não consegui interromper o cancelamento.';
      }
  }
}

export function adaptarRespostaDaAgenda(
  resultado: ResultadoAgenda
): RespostaAgenda {
  return {
    tipo: 'agenda',
    operacao: resultado.operacao,
    estado: resultado.estado,
    titulo: resultado.titulo,
    eventos: resultado.eventos,
    texto: resultado.texto,
    textoFalado: criarTextoFalado(resultado),
    erro: resultado.estado === 'erro',
  };
}
