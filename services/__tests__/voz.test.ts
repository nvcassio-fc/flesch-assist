import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    requestPermissionsAsync: vi.fn(),
    isRecognitionAvailable: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    abort: vi.fn(),
    addListener: vi.fn(),
  },
}));

import {
  ExpoSpeechRecognitionModule,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

import {
  erroEhAusenciaDeFala,
  erroEhCancelamentoVoluntario,
  obterTranscricaoFinalAceita,
} from '../../hooks/use-entrada-voz';
import {
  assinarEventosDeReconhecimento,
  cancelarReconhecimentoDeVoz,
  iniciarReconhecimentoDeVoz,
  pararReconhecimentoDeVoz,
  reconhecimentoDeVozDisponivel,
  solicitarPermissaoDeVoz,
} from '../reconhecimento-voz';

const modulo = vi.mocked(ExpoSpeechRecognitionModule);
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
