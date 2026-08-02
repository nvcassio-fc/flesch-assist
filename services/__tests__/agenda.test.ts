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
  cancelarEventoPorHorarioEstruturado,
  confirmarCancelamento,
  confirmarCancelamentoEstruturado,
  criarEventoNatural,
  criarEventoNaturalEstruturado,
  desistirDoCancelamento,
  desistirDoCancelamentoEstruturado,
  interpretarDataHora,
  limparCancelamentoPendenteParaTestes,
  limparTitulo,
  listarEventosHoje,
  listarEventosHojeEstruturado,
  selecionarEventoParaCancelamento,
  selecionarEventoParaCancelamentoEstruturado,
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
    expect(resposta).toBe(
      `Evento alinhamento agendado com sucesso para ${new Date(inicio).toLocaleDateString('pt-BR')} às 14:30.`
    );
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

    expect(preparacao).toBe(
      'Encontrei Consulta às 14:00. Confirma o cancelamento?'
    );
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

    expect(resposta).toBe(
      'Não encontrei compromisso exatamente nesse horário. Nesse dia encontrei: Reunião técnica às 09:00, Entrega do veículo às 16:30.'
    );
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
    expect(lista).toBe(
      'Encontrei mais de um compromisso nesse horário: 1: Reunião técnica; 2: Entrega do veículo. Diga "opção" e o número do compromisso que deseja cancelar.'
    );
    expect(apagarEvento).not.toHaveBeenCalled();

    const escolha = selecionarEventoParaCancelamento('opção 2');
    expect(escolha).toBe(
      'Você escolheu Entrega do veículo às 14:00. Confirma o cancelamento?'
    );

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

describe('agenda estruturada', () => {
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

  it('estrutura listagem sem compromissos', async () => {
    const resposta = await listarEventosHojeEstruturado();

    expect(resposta).toEqual({
      operacao: 'listar',
      estado: 'vazio',
      titulo: 'Agenda de hoje',
      eventos: [],
      texto: 'Você não possui compromissos hoje.',
    });
  });

  it('estrutura listagem com um compromisso e preserva o offset', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Dentista',
        startDate: '2026-07-29T09:00:00-03:00',
      },
    ] as never);

    const resposta = await listarEventosHojeEstruturado();

    expect(resposta.eventos).toEqual([
      {
        id: 'evento-1',
        titulo: 'Dentista',
        inicio: '2026-07-29T09:00:00-03:00',
        horario: '09:00',
      },
    ]);
  });

  it('estrutura listagem com vários compromissos', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Dentista',
        startDate: '2026-07-29T09:00:00-03:00',
      },
      {
        id: 'evento-2',
        title: 'Reunião',
        startDate: '2026-07-29T14:00:00-03:00',
      },
    ] as never);

    const resposta = await listarEventosHojeEstruturado();

    expect(resposta.estado).toBe('sucesso');
    expect(resposta.eventos).toHaveLength(2);
    expect(resposta.eventos.map((evento) => evento.titulo)).toEqual([
      'Dentista',
      'Reunião',
    ]);
  });

  it('estrutura criação com título, data e horário reais', async () => {
    const resposta = await criarEventoNaturalEstruturado(
      'agendar alinhamento amanhã às 14:30'
    );

    expect(resposta).toMatchObject({
      operacao: 'criar',
      estado: 'sucesso',
      titulo: 'Compromisso criado',
      eventos: [
        {
          id: 'evento-criado',
          titulo: 'alinhamento',
          horario: '14:30',
        },
      ],
    });
    expect(resposta.eventos[0].inicio).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
    );
  });

  it('estrutura pedido de confirmação de cancelamento', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-30T14:00:00-03:00',
      },
    ] as never);

    const resposta = await cancelarEventoPorHorarioEstruturado(
      'cancelar compromisso amanhã às 14h'
    );

    expect(resposta).toMatchObject({
      operacao: 'preparar_cancelamento',
      estado: 'confirmacao',
      titulo: 'Confirmar cancelamento?',
      eventos: [{ id: 'evento-1', titulo: 'Consulta', horario: '14:00' }],
    });
  });

  it('estrutura seleção entre vários eventos no mesmo horário', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-30T14:00:00-03:00',
      },
      {
        id: 'evento-2',
        title: 'Entrega',
        startDate: '2026-07-30T14:00:00-03:00',
      },
    ] as never);

    const opcoes = await cancelarEventoPorHorarioEstruturado(
      'cancelar compromisso amanhã às 14h'
    );
    const escolha = selecionarEventoParaCancelamentoEstruturado('opção 2');

    expect(opcoes.estado).toBe('selecao');
    expect(opcoes.eventos).toHaveLength(2);
    expect(escolha).toMatchObject({
      operacao: 'selecionar_cancelamento',
      estado: 'confirmacao',
      eventos: [{ id: 'evento-2', titulo: 'Entrega' }],
    });
  });

  it('estrutura cancelamento concluído', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-30T14:00:00-03:00',
      },
    ] as never);

    await cancelarEventoPorHorarioEstruturado(
      'cancelar compromisso amanhã às 14h'
    );
    const resposta = await confirmarCancelamentoEstruturado();

    expect(resposta).toMatchObject({
      operacao: 'confirmar_cancelamento',
      estado: 'sucesso',
      titulo: 'Compromisso cancelado',
      eventos: [{ id: 'evento-1', titulo: 'Consulta' }],
    });
    expect(apagarEvento).toHaveBeenCalledWith('evento-1');
  });

  it('estrutura desistência e mantém o evento intacto', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-30T14:00:00-03:00',
      },
    ] as never);

    await cancelarEventoPorHorarioEstruturado(
      'cancelar compromisso amanhã às 14h'
    );
    const resposta = desistirDoCancelamentoEstruturado();

    expect(resposta).toMatchObject({
      operacao: 'desistir_cancelamento',
      estado: 'sucesso',
      titulo: 'Cancelamento interrompido',
    });
    expect(apagarEvento).not.toHaveBeenCalled();
  });

  it('mantém compatibilidade exata da desistência legada', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-30T14:00:00-03:00',
      },
    ] as never);

    await cancelarEventoPorHorario(
      'cancelar compromisso amanhã às 14h'
    );

    expect(desistirDoCancelamento()).toBe(
      'Cancelamento interrompido. Nenhum compromisso foi apagado.'
    );
  });

  it('estrutura horário sem correspondência com outros eventos do dia', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Reunião técnica',
        startDate: '2026-07-30T09:00:00-03:00',
      },
      {
        id: 'evento-2',
        title: 'Entrega',
        startDate: '2026-07-30T16:30:00-03:00',
      },
    ] as never);

    const resposta = await cancelarEventoPorHorarioEstruturado(
      'cancelar compromisso amanhã às 15h'
    );

    expect(resposta).toMatchObject({
      operacao: 'preparar_cancelamento',
      estado: 'nao_encontrado',
      titulo: 'Nenhum compromisso às 15:00',
    });
    expect(resposta.eventos).toHaveLength(2);
  });

  it('estrutura erro de permissão sem depender do texto', async () => {
    permissao.mockResolvedValue({ status: 'denied' } as never);

    const resposta = await listarEventosHojeEstruturado();

    expect(resposta).toEqual({
      operacao: 'listar',
      estado: 'erro',
      eventos: [],
      texto: 'Não consegui acessar os compromissos da agenda.',
    });
  });

  it('mantém compatibilidade exata da mensagem legada de listagem', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Dentista',
        startDate: '2026-07-29T09:00:00-03:00',
      },
    ] as never);

    await expect(listarEventosHoje()).resolves.toBe(
      'Hoje você tem: Dentista às 09:00. '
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
    criarEvento.mockResolvedValue('evento-criado');
    apagarEvento.mockResolvedValue();
  });

  it('preserva a resposta da entrada vazia', async () => {
    await expect(processarComando('   ')).resolves.toEqual({
      tipo: 'conversa',
      texto: 'Digite um comando para eu executar.',
      textoFalado: 'Diga ou digite um comando.',
      erro: false,
    });
  });

  it('preserva a listagem da agenda pela fachada pública', async () => {
    await expect(processarComando('mostrar agenda de hoje')).resolves.toEqual({
      tipo: 'agenda',
      operacao: 'listar',
      estado: 'vazio',
      titulo: 'Agenda de hoje',
      eventos: [],
      texto: 'Você não possui compromissos hoje.',
      textoFalado: 'Você não tem compromissos hoje.',
      erro: false,
    });
  });

  it('preserva a criação pela fachada pública', async () => {
    const resposta = await processarComando(
      'agendar alinhamento amanhã às 14:30'
    );

    expect(resposta).toMatchObject({
      tipo: 'agenda',
      operacao: 'criar',
      estado: 'sucesso',
      titulo: 'Compromisso criado',
      eventos: [
        {
          id: 'evento-criado',
          titulo: 'alinhamento',
          horario: '14:30',
        },
      ],
      textoFalado: expect.stringContaining('Agendei alinhamento'),
      erro: false,
    });
  });

  it('preserva a preparação e a seleção do cancelamento pela fachada', async () => {
    obterEventos.mockResolvedValue([
      {
        id: 'evento-1',
        title: 'Consulta',
        startDate: '2026-07-31T14:00:00-03:00',
      },
      {
        id: 'evento-2',
        title: 'Entrega',
        startDate: '2026-07-31T14:00:00-03:00',
      },
    ] as never);

    const preparacao = await processarComando(
      'cancelar compromisso amanhã às 14h'
    );
    const selecao = await processarComando('opção 2');

    expect(preparacao).toMatchObject({
      tipo: 'agenda',
      operacao: 'preparar_cancelamento',
      estado: 'selecao',
      eventos: [{ titulo: 'Consulta' }, { titulo: 'Entrega' }],
    });
    expect(selecao).toMatchObject({
      tipo: 'agenda',
      operacao: 'selecionar_cancelamento',
      estado: 'confirmacao',
      eventos: [{ titulo: 'Entrega' }],
      textoFalado: expect.stringContaining('Confirma o cancelamento?'),
    });
  });

  it('preserva a pesquisa provisória atual', async () => {
    await expect(
      processarComando('pesquisar falha técnica')
    ).resolves.toEqual({
      tipo: 'conversa',
      texto: 'Iniciando pesquisa técnica automotiva...',
      textoFalado: 'Iniciando pesquisa técnica automotiva.',
      erro: false,
    });
  });

  it('mantem o diagnostico fechado sem porta segura configurada', async () => {
    await expect(
      processarComando('diagnosticar problema no carro')
    ).resolves.toMatchObject({
      tipo: 'diagnostico',
      erro: true,
      falha: { codigo: 'SERVICO_INDISPONIVEL' },
    });
  });

  it('usa a mesma fachada e resposta para texto e voz', async () => {
    const porTexto = await processarComando('acenda a luz', {
      origem: 'texto',
      sessaoId: 'sessao-compartilhada',
    });
    const porVoz = await processarComando('acenda a luz', {
      origem: 'voz',
      sessaoId: 'sessao-compartilhada',
    });

    expect(porVoz).toEqual(porTexto);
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
      textoFalado: 'Não consegui processar esse comando agora.',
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
