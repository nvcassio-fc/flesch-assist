import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-calendar', () => ({
  EntityTypes: {
    EVENT: 'event',
  },
  requestCalendarPermissionsAsync: vi.fn(),
  getCalendarsAsync: vi.fn(),
  getEventsAsync: vi.fn(),
  createEventAsync: vi.fn(),
  deleteEventAsync: vi.fn(),
}));

import * as Calendar from 'expo-calendar';

import {
  cancelarEventoPorHorario,
  confirmarCancelamento,
  criarEventoNatural,
  interpretarDataHora,
  limparCancelamentoPendenteParaTestes,
  limparTitulo,
  listarEventosHoje,
  selecionarEventoParaCancelamento,
} from '../agenda';
import {
  MENSAGEM_ERRO_PROCESSAMENTO,
  processarComando,
} from '../assistente';

const permissao = vi.mocked(Calendar.requestCalendarPermissionsAsync);
const obterCalendarios = vi.mocked(Calendar.getCalendarsAsync);
const obterEventos = vi.mocked(Calendar.getEventsAsync);
const criarEvento = vi.mocked(Calendar.createEventAsync);
const apagarEvento = vi.mocked(Calendar.deleteEventAsync);

describe('agenda', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limparCancelamentoPendenteParaTestes();

    permissao.mockResolvedValue({ status: 'granted' } as never);
    obterCalendarios.mockResolvedValue([
      {
        id: 'calendario-1',
        title: 'Agenda',
        allowsModifications: true,
      },
    ] as never);
    obterEventos.mockResolvedValue([] as never);
    criarEvento.mockResolvedValue('evento-criado');
    apagarEvento.mockResolvedValue();
  });

  it('lista os eventos de hoje', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Diagnóstico do Gol',
        startDate: '2026-07-27T09:00:00-03:00',
      },
      {
        id: 'evento-2',
        title: 'Entrega da Captiva',
        startDate: '2026-07-27T17:00:00-03:00',
      },
    ] as never);

    const resposta = await listarEventosHoje();

    expect(resposta).toContain('Diagnóstico do Gol às 09:00');
    expect(resposta).toContain('Entrega da Captiva às 17:00');
  });

  it('cria compromisso com título, data e duração atuais', async () => {
    const resposta = await criarEventoNatural(
      'agendar alinhamento amanhã às 14:30'
    );

    expect(criarEvento).toHaveBeenCalledOnce();
    expect(criarEvento).toHaveBeenCalledWith(
      'calendario-1',
      expect.objectContaining({
        title: 'alinhamento',
        timeZone: 'America/Sao_Paulo',
      })
    );

    const evento = criarEvento.mock.calls[0]![1]!;
    const inicio = evento.startDate as string | Date;
    const fim = evento.endDate as string | Date;
    expect(new Date(fim).getTime() - new Date(inicio).getTime())
      .toBe(60 * 60 * 1000);
    expect(resposta).toContain('agendado com sucesso');
  });

  it('interpreta hoje, amanhã e horários explícitos', () => {
    const agora = new Date('2026-07-27T10:20:00-03:00');
    const hoje = interpretarDataHora('agendar reunião hoje às 9:15', { agora });
    const amanha = interpretarDataHora('agendar revisão amanhã 16h', { agora });
    const horaFalado = interpretarDataHora('agendar entrega hoje às 14', {
      agora,
    });

    expect(hoje.data.getDate()).toBe(27);
    expect(hoje.data.getHours()).toBe(9);
    expect(hoje.data.getMinutes()).toBe(15);
    expect(amanha.data.getDate()).toBe(28);
    expect(amanha.data.getHours()).toBe(16);
    expect(amanha.horarioInformado).toBe(true);
    expect(horaFalado.data.getHours()).toBe(14);
  });

  it('não interpreta números comuns como horário', () => {
    const agora = new Date('2026-07-27T10:20:00-03:00');
    const resultado = interpretarDataHora('agendar revisão do carro 2016', {
      agora,
    });

    expect(resultado.horarioInformado).toBe(false);
    expect(resultado.data.getHours()).toBe(11);
  });

  it('rejeita horário inválido', () => {
    expect(() =>
      interpretarDataHora('agendar teste às 25:70')
    ).toThrow('Horário inválido.');
  });

  it('preserva partes internas das palavras ao limpar o título', () => {
    expect(limparTitulo('agendar dentista amanhã às 15h')).toBe('dentista');
  });

  it('exige confirmação antes de cancelar um compromisso', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-28T14:00:00-03:00',
      },
    ] as never);

    const preparacao = await cancelarEventoPorHorario(
      'cancelar compromisso amanhã às 14h'
    );

    expect(preparacao).toContain('Confirma o cancelamento?');
    expect(apagarEvento).not.toHaveBeenCalled();

    const confirmacao = await confirmarCancelamento();

    expect(apagarEvento).toHaveBeenCalledWith('evento-1');
    expect(confirmacao).toBe('Compromisso Consulta cancelado com sucesso.');
  });

  it('não usa horário automático para cancelar sem horário', async () => {
    const resposta = await cancelarEventoPorHorario(
      'cancelar compromisso amanhã'
    );

    expect(resposta).toBe(
      'Informe o horário do compromisso que deseja cancelar.'
    );
    expect(obterEventos).not.toHaveBeenCalled();
    expect(apagarEvento).not.toHaveBeenCalled();
  });

  it('descarta cancelamento antigo quando a nova tentativa não tem horário', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-antigo',
        title: 'Consulta',
        startDate: '2026-07-28T14:00:00-03:00',
      },
    ] as never);

    await cancelarEventoPorHorario('cancelar compromisso amanhã às 14h');
    await cancelarEventoPorHorario('cancelar compromisso amanhã');
    const confirmacao = await confirmarCancelamento();

    expect(confirmacao).toBe('Não há cancelamento aguardando confirmação.');
    expect(apagarEvento).not.toHaveBeenCalled();
  });

  it('lista os demais eventos do dia quando o horário não é encontrado', async () => {
    obterEventos
      .mockResolvedValueOnce([
        {
          id: 'evento-antigo',
          title: 'Consulta',
          startDate: '2026-07-28T14:00:00-03:00',
        },
      ] as never)
      .mockResolvedValueOnce([
      {
        id: 'evento-1',
        title: 'Reunião técnica',
        startDate: '2026-07-28T09:00:00-03:00',
      },
      {
        id: 'evento-2',
        title: 'Entrega do veículo',
        startDate: '2026-07-28T16:30:00-03:00',
      },
      ] as never);

    await cancelarEventoPorHorario('cancelar compromisso amanhã às 14h');
    const resposta = await cancelarEventoPorHorario(
      'cancelar compromisso amanhã às 15h'
    );
    const confirmacao = await confirmarCancelamento();

    expect(resposta).toContain(
      'Não encontrei compromisso exatamente nesse horário.'
    );
    expect(resposta).toContain('Reunião técnica às 09:00');
    expect(resposta).toContain('Entrega do veículo às 16:30');
    expect(confirmacao).toBe('Não há cancelamento aguardando confirmação.');
    expect(apagarEvento).not.toHaveBeenCalled();
  });

  it('descarta cancelamento antigo quando a nova tentativa falha', async () => {
    obterEventos.mockResolvedValueOnce([
      {
        id: 'evento-antigo',
        title: 'Consulta',
        startDate: '2026-07-28T14:00:00-03:00',
      },
    ] as never);

    await cancelarEventoPorHorario('cancelar compromisso amanhã às 14h');
    permissao.mockResolvedValueOnce({ status: 'denied' } as never);
    await cancelarEventoPorHorario('cancelar compromisso amanhã às 15h');
    const confirmacao = await confirmarCancelamento();

    expect(confirmacao).toBe('Não há cancelamento aguardando confirmação.');
    expect(apagarEvento).not.toHaveBeenCalled();
  });

  it('solicita escolha quando há mais de um evento no mesmo horário', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Reunião técnica',
        startDate: '2026-07-28T14:00:00-03:00',
      },
      {
        id: 'evento-2',
        title: 'Entrega do veículo',
        startDate: '2026-07-28T14:00:00-03:00',
      },
    ] as never);

    const lista = await cancelarEventoPorHorario(
      'cancelar compromisso amanhã às 14h'
    );
    expect(lista).toContain('1: Reunião técnica');
    expect(lista).toContain('2: Entrega do veículo');
    expect(apagarEvento).not.toHaveBeenCalled();

    const escolha = selecionarEventoParaCancelamento('opção 2');
    expect(escolha).toContain('Você escolheu Entrega do veículo');

    await confirmarCancelamento();
    expect(apagarEvento).toHaveBeenCalledWith('evento-2');
  });

  it('trata permissão da agenda negada ao listar eventos', async () => {
    permissao.mockResolvedValue({ status: 'denied' } as never);

    const resposta = await listarEventosHoje();

    expect(resposta).toBe(
      'Não consegui acessar os compromissos da agenda.'
    );
  });
});

describe('assistente', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limparCancelamentoPendenteParaTestes();
    permissao.mockResolvedValue({ status: 'granted' } as never);
    obterCalendarios.mockResolvedValue([
      {
        id: 'calendario-1',
        title: 'Agenda',
        allowsModifications: true,
      },
    ] as never);
    obterEventos.mockResolvedValue([] as never);
    apagarEvento.mockResolvedValue();
  });

  it('responde a comando não reconhecido', async () => {
    await expect(processarComando('acenda a luz')).resolves.toEqual({
      tipo: 'conversa',
      texto: 'Desculpe, ainda não entendi esse comando.',
      textoFalado: 'Desculpe, ainda não entendi esse comando.',
      erro: false,
    });
  });

  it('responde de forma amigável quando o processamento falha', async () => {
    await expect(
      processarComando(null as unknown as string)
    ).resolves.toEqual({
      tipo: 'conversa',
      texto: MENSAGEM_ERRO_PROCESSAMENTO,
      textoFalado: MENSAGEM_ERRO_PROCESSAMENTO,
      erro: true,
    });
  });

  it.each([
    'sim',
    'confirmar',
    'confirmo',
    'sim, confirmar',
    'pode cancelar',
  ])('aceita "%s" como confirmação de cancelamento', async (comando) => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-28T14:00:00-03:00',
      },
    ] as never);

    await cancelarEventoPorHorario('cancelar compromisso amanhã às 14h');
    await processarComando(comando);

    expect(apagarEvento).toHaveBeenCalledWith('evento-1');
  });

  it('descarta o cancelamento pendente quando ele é abandonado', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-28T14:00:00-03:00',
      },
    ] as never);

    await cancelarEventoPorHorario('cancelar compromisso amanhã às 14h');
    await processarComando('não cancelar');
    const confirmacao = await confirmarCancelamento();

    expect(confirmacao).toBe('Não há cancelamento aguardando confirmação.');
    expect(apagarEvento).not.toHaveBeenCalled();
  });
});
