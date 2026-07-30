import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    getPermissionsAsync: vi.fn(),
    requestPermissionsAsync: vi.fn(),
    isRecognitionAvailable: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    abort: vi.fn(),
    addListener: vi.fn(),
  },
}));

vi.mock('react-native', () => ({
  AppState: {
    addEventListener: vi.fn(() => ({ remove: vi.fn() })),
  },
}));

import {
  ExpoSpeechRecognitionModule,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

import {
  INTERVALO_REABERTURA_CONVERSA_MS,
  INTERVALO_RECUPERACAO_SILENCIO_MS,
  MAXIMO_SILENCIOS_CONSECUTIVOS,
  deveReiniciarConversa,
  erroEhAusenciaDeFala,
  erroEhCancelamentoVoluntario,
  obterTranscricaoFinalAceita,
  resolverPermissaoDeVoz,
} from '../../hooks/use-entrada-voz';
import {
  assinarEventosDeReconhecimento,
  cancelarReconhecimentoDeVoz,
  consultarPermissaoDeVoz,
  iniciarReconhecimentoDeVoz,
  pararReconhecimentoDeVoz,
  reconhecimentoDeVozDisponivel,
  solicitarPermissaoDeVoz,
} from '../reconhecimento-voz';

const modulo = vi.mocked(ExpoSpeechRecognitionModule);
const consultarPermissaoMock =
  ExpoSpeechRecognitionModule.getPermissionsAsync as unknown as ReturnType<
    typeof vi.fn
  >;
const solicitarPermissaoMock =
  ExpoSpeechRecognitionModule.requestPermissionsAsync as unknown as ReturnType<
    typeof vi.fn
  >;
const disponibilidadeMock =
  ExpoSpeechRecognitionModule.isRecognitionAvailable as unknown as ReturnType<
    typeof vi.fn
  >;
const adicionarListenerMock =
  ExpoSpeechRecognitionModule.addListener as unknown as ReturnType<
    typeof vi.fn
  >;

describe('resolução da permissão de voz', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inicia o reconhecimento após a concessão sem solicitar novamente', async () => {
    const consultar = vi
      .fn()
      .mockResolvedValueOnce({ granted: false, canAskAgain: true })
      .mockResolvedValueOnce({ granted: true, canAskAgain: true });
    const solicitar = vi
      .fn()
      .mockResolvedValue({ granted: false, canAskAgain: true });

    const estado = await resolverPermissaoDeVoz({ consultar, solicitar });

    if (estado === 'autorizada') {
      iniciarReconhecimentoDeVoz();
    }

    expect(estado).toBe('autorizada');
    expect(solicitar).toHaveBeenCalledOnce();
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(modulo.start).toHaveBeenCalledOnce();
  });

  it('usa imediatamente o resultado autorizado da solicitação', async () => {
    const consultar = vi
      .fn()
      .mockResolvedValue({ granted: false, canAskAgain: true });
    const solicitar = vi
      .fn()
      .mockResolvedValue({ granted: true, canAskAgain: true });

    await expect(
      resolverPermissaoDeVoz({ consultar, solicitar })
    ).resolves.toBe('autorizada');
    expect(solicitar).toHaveBeenCalledOnce();
    expect(consultar).toHaveBeenCalledOnce();
  });

  it('mantém a permissão negada sem repetir a solicitação', async () => {
    const consultar = vi
      .fn()
      .mockResolvedValueOnce({ granted: false, canAskAgain: true })
      .mockResolvedValueOnce({ granted: false, canAskAgain: true });
    const solicitar = vi
      .fn()
      .mockResolvedValue({ granted: false, canAskAgain: true });

    await expect(
      resolverPermissaoDeVoz({ consultar, solicitar })
    ).resolves.toBe('negada');
    expect(solicitar).toHaveBeenCalledOnce();
  });

  it('identifica permissão bloqueada sem abrir novo pedido', async () => {
    const consultar = vi
      .fn()
      .mockResolvedValue({ granted: false, canAskAgain: false });
    const solicitar = vi.fn();

    await expect(
      resolverPermissaoDeVoz({ consultar, solicitar })
    ).resolves.toBe('bloqueada');
    expect(solicitar).not.toHaveBeenCalled();
  });
});

describe('serviço de reconhecimento de voz', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('solicita permissão pelo módulo nativo', async () => {
    const permissao = {
      granted: true,
      canAskAgain: true,
      expires: 'never',
      status: 'granted',
    };
    solicitarPermissaoMock.mockResolvedValue(permissao);

    await expect(solicitarPermissaoDeVoz()).resolves.toBe(permissao);
  });

  it('consulta permissão pelo módulo nativo', async () => {
    const permissao = {
      granted: false,
      canAskAgain: true,
      expires: 'never',
      status: 'undetermined',
    };
    consultarPermissaoMock.mockResolvedValue(permissao);

    await expect(consultarPermissaoDeVoz()).resolves.toBe(permissao);
  });

  it('consulta disponibilidade pelo módulo nativo', () => {
    disponibilidadeMock.mockReturnValue(true);

    expect(reconhecimentoDeVozDisponivel()).toBe(true);
  });

  it('inicia uma sessão não contínua em português', () => {
    iniciarReconhecimentoDeVoz();

    expect(modulo.start).toHaveBeenCalledWith({
      lang: 'pt-BR',
      interimResults: true,
      continuous: false,
      maxAlternatives: 1,
    });
  });

  it('delega parada e cancelamento ao módulo nativo', () => {
    pararReconhecimentoDeVoz();
    cancelarReconhecimentoDeVoz();

    expect(modulo.stop).toHaveBeenCalledOnce();
    expect(modulo.abort).toHaveBeenCalledOnce();
  });

  it('registra e remove todos os listeners da sessão', () => {
    const remocoes = Array.from({ length: 5 }, () => vi.fn());
    remocoes.forEach((remove) => {
      adicionarListenerMock.mockReturnValueOnce({ remove });
    });

    const remover = assinarEventosDeReconhecimento({
      aoIniciar: vi.fn(),
      aoResultado: vi.fn(),
      aoAusenciaDeFala: vi.fn(),
      aoErro: vi.fn(),
      aoEncerrar: vi.fn(),
    });

    expect(adicionarListenerMock.mock.calls.map(([evento]) => evento))
      .toEqual(['start', 'result', 'nomatch', 'error', 'end']);

    remover();
    remocoes.forEach((remove) => {
      expect(remove).toHaveBeenCalledOnce();
    });
  });
});

describe('proteção da sessão de voz', () => {
  const resultadoFinal: ExpoSpeechRecognitionResultEvent = {
    isFinal: true,
    results: [
      {
        transcript: '  agenda hoje  ',
        confidence: 0.9,
        segments: [],
      },
    ],
  };

  it('aceita o primeiro resultado final válido da sessão ativa', () => {
    expect(
      obterTranscricaoFinalAceita({
        sessaoDoEvento: 2,
        sessaoAtiva: 2,
        sessaoIniciada: 2,
        resultadoEnviado: false,
        evento: resultadoFinal,
      })
    ).toBe('agenda hoje');
  });

  it('não aceita transcrição parcial', () => {
    expect(
      obterTranscricaoFinalAceita({
        sessaoDoEvento: 2,
        sessaoAtiva: 2,
        sessaoIniciada: 2,
        resultadoEnviado: false,
        evento: { ...resultadoFinal, isFinal: false },
      })
    ).toBeNull();
  });

  it('não aceita resultado vazio', () => {
    expect(
      obterTranscricaoFinalAceita({
        sessaoDoEvento: 2,
        sessaoAtiva: 2,
        sessaoIniciada: 2,
        resultadoEnviado: false,
        evento: {
          isFinal: true,
          results: [
            { transcript: '   ', confidence: 0, segments: [] },
          ],
        },
      })
    ).toBeNull();
  });

  it('ignora evento tardio de outra sessão', () => {
    expect(
      obterTranscricaoFinalAceita({
        sessaoDoEvento: 1,
        sessaoAtiva: 2,
        sessaoIniciada: 2,
        resultadoEnviado: false,
        evento: resultadoFinal,
      })
    ).toBeNull();
  });

  it('ignora resultados depois do primeiro envio', () => {
    expect(
      obterTranscricaoFinalAceita({
        sessaoDoEvento: 2,
        sessaoAtiva: 2,
        sessaoIniciada: 2,
        resultadoEnviado: true,
        evento: resultadoFinal,
      })
    ).toBeNull();
  });

  it('diferencia cancelamento voluntário de ausência de fala', () => {
    expect(
      erroEhCancelamentoVoluntario({
        error: 'aborted',
        message: 'cancelado',
      })
    ).toBe(true);
    expect(
      erroEhAusenciaDeFala({
        error: 'no-speech',
        message: 'sem fala',
      })
    ).toBe(true);
    expect(
      erroEhAusenciaDeFala({
        error: 'network',
        message: 'rede',
      })
    ).toBe(false);
  });
});

describe('proteção do modo conversa', () => {
  const contextoValido = {
    modoConversaAtivo: true,
    componenteMontado: true,
    aplicativoAtivo: true,
    geracaoEsperada: 4,
    geracaoAtual: 4,
    estado: 'ocioso' as const,
    sessaoAtiva: null,
  };

  it('reinicia somente quando todas as condições de segurança são válidas', () => {
    expect(deveReiniciarConversa(contextoValido)).toBe(true);
  });

  it.each([
    ['modo desligado', { modoConversaAtivo: false }],
    ['componente desmontado', { componenteMontado: false }],
    ['aplicativo em background', { aplicativoAtivo: false }],
    ['geração antiga', { geracaoAtual: 5 }],
    ['estado falando', { estado: 'falando' as const }],
    ['sessão já ativa', { sessaoAtiva: 9 }],
  ])('não reinicia com %s', (_cenario, alteracao) => {
    expect(
      deveReiniciarConversa({
        ...contextoValido,
        ...alteracao,
      })
    ).toBe(false);
  });

  it('usa intervalo de segurança e recuperação de silêncio limitada', () => {
    expect(INTERVALO_REABERTURA_CONVERSA_MS).toBeGreaterThan(0);
    expect(INTERVALO_RECUPERACAO_SILENCIO_MS).toBeGreaterThan(
      INTERVALO_REABERTURA_CONVERSA_MS
    );
    expect(MAXIMO_SILENCIOS_CONSECUTIVOS).toBe(2);
  });
});
