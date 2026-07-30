import { beforeEach, describe, expect, it, vi } from 'vitest';

const speechMock = vi.hoisted(() => ({
  getAvailableVoicesAsync: vi.fn(),
  speak: vi.fn(),
  stop: vi.fn(),
}));

vi.mock('expo-speech', () => ({
  VoiceQuality: {
    Default: 'Default',
    Enhanced: 'Enhanced',
  },
  ...speechMock,
}));

import { criarSintetizadorDeVoz } from '../sintese-voz';
import { CONFIGURACAO_VOZ_NATIVA } from '../sintese-voz/configuracao';
import {
  selecionarMelhorVozPtBr,
  SintetizadorAndroid,
} from '../sintese-voz/sintetizador-android';
import {
  ErroSinteseInterrompida,
  ErroSinteseVoz,
  VozDisponivel,
} from '../../types/sintetizador-de-voz';

const obterVozesMock = speechMock.getAvailableVoicesAsync;
const falarMock = speechMock.speak;
const pararMock = speechMock.stop;

const vozes: VozDisponivel[] = [
  {
    identificador: 'en-default',
    idioma: 'en-US',
    nome: 'English',
    qualidade: 'padrao',
  },
  {
    identificador: 'pt-default',
    idioma: 'pt-BR',
    nome: 'Português padrão',
    qualidade: 'padrao',
  },
  {
    identificador: 'pt-enhanced',
    idioma: 'pt-BR',
    nome: 'Português aprimorado',
    qualidade: 'aprimorada',
  },
];

describe('seleção de voz nativa', () => {
  it('prefere o identificador configurado', () => {
    expect(
      selecionarMelhorVozPtBr(vozes, 'pt-default')?.identificador
    ).toBe('pt-default');
  });

  it('prefere voz pt-BR aprimorada sem identificador configurado', () => {
    expect(selecionarMelhorVozPtBr(vozes)?.identificador).toBe(
      'pt-enhanced'
    );
  });

  it('usa qualquer voz pt-BR quando não há aprimorada', () => {
    expect(
      selecionarMelhorVozPtBr(vozes.slice(0, 2))?.identificador
    ).toBe('pt-default');
  });

  it('retorna indefinido quando não há voz pt-BR', () => {
    expect(selecionarMelhorVozPtBr(vozes.slice(0, 1))).toBeUndefined();
  });
});

describe('SintetizadorAndroid', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    CONFIGURACAO_VOZ_NATIVA.vozPreferencial = undefined;
    obterVozesMock.mockResolvedValue([
      {
        identifier: 'pt-enhanced',
        language: 'pt-BR',
        name: 'Português aprimorado',
        quality: 'Enhanced',
      },
    ]);
    pararMock.mockResolvedValue(undefined);
  });

  it('é criado pela fábrica usando somente o contrato público', () => {
    const sintetizador = criarSintetizadorDeVoz();

    expect(sintetizador).toEqual(
      expect.objectContaining({
        falar: expect.any(Function),
        parar: expect.any(Function),
        estaFalando: expect.any(Function),
        listarVozesDisponiveis: expect.any(Function),
      })
    );
  });

  it('consulta e mantém as vozes em cache na memória', async () => {
    const sintetizador = new SintetizadorAndroid();

    await sintetizador.listarVozesDisponiveis();
    await sintetizador.listarVozesDisponiveis();

    expect(obterVozesMock).toHaveBeenCalledOnce();
  });

  it('usa configuração central e resolve somente na conclusão natural', async () => {
    const sintetizador = new SintetizadorAndroid();
    const promessa = sintetizador.falar('Resposta curta.');

    await vi.waitFor(() => expect(falarMock).toHaveBeenCalledOnce());
    const opcoes = falarMock.mock.calls[0][1]!;

    expect(opcoes).toEqual(
      expect.objectContaining({
        language: 'pt-BR',
        pitch: 1,
        rate: 0.95,
        voice: 'pt-enhanced',
      })
    );
    expect(sintetizador.estaFalando()).toBe(true);

    opcoes.onDone?.();

    await expect(promessa).resolves.toBeUndefined();
    expect(sintetizador.estaFalando()).toBe(false);
  });

  it('omite voice quando nenhuma voz pt-BR está disponível', async () => {
    obterVozesMock.mockResolvedValue([]);
    const sintetizador = new SintetizadorAndroid();
    const promessa = sintetizador.falar('Resposta curta.');

    await vi.waitFor(() => expect(falarMock).toHaveBeenCalledOnce());
    const opcoes = falarMock.mock.calls[0][1]!;
    expect(opcoes.voice).toBeUndefined();
    expect(opcoes.language).toBe('pt-BR');

    opcoes.onDone?.();
    await promessa;
  });

  it('rejeita a fala ativa com erro tipado ao parar', async () => {
    const sintetizador = new SintetizadorAndroid();
    const promessa = sintetizador.falar('Resposta curta.');

    await vi.waitFor(() => expect(falarMock).toHaveBeenCalledOnce());
    await sintetizador.parar();

    await expect(promessa).rejects.toBeInstanceOf(
      ErroSinteseInterrompida
    );
    expect(pararMock).toHaveBeenCalledOnce();
    expect(sintetizador.estaFalando()).toBe(false);
  });

  it('impede o início nativo quando interrompido durante a consulta de vozes', async () => {
    let resolverVozes!: (vozes: never[]) => void;
    obterVozesMock.mockReturnValue(
      new Promise((resolver) => {
        resolverVozes = resolver;
      })
    );
    const sintetizador = new SintetizadorAndroid();
    const promessa = sintetizador.falar('Resposta curta.');

    expect(sintetizador.estaFalando()).toBe(true);
    await sintetizador.parar();
    resolverVozes([]);

    await expect(promessa).rejects.toBeInstanceOf(
      ErroSinteseInterrompida
    );
    await vi.waitFor(() => expect(falarMock).not.toHaveBeenCalled());
  });

  it('rejeita com erro de síntese em falha real', async () => {
    const sintetizador = new SintetizadorAndroid();
    const promessa = sintetizador.falar('Resposta curta.');

    await vi.waitFor(() => expect(falarMock).toHaveBeenCalledOnce());
    falarMock.mock.calls[0][1]?.onError?.(new Error('falha nativa'));

    await expect(promessa).rejects.toBeInstanceOf(ErroSinteseVoz);
    expect(sintetizador.estaFalando()).toBe(false);
  });

  it('ignora callback antigo depois da interrupção', async () => {
    const sintetizador = new SintetizadorAndroid();
    const promessa = sintetizador.falar('Resposta curta.');

    await vi.waitFor(() => expect(falarMock).toHaveBeenCalledOnce());
    const callbackAntigo = falarMock.mock.calls[0][1]?.onDone;
    await sintetizador.parar();
    await expect(promessa).rejects.toBeInstanceOf(
      ErroSinteseInterrompida
    );

    callbackAntigo?.();
    expect(sintetizador.estaFalando()).toBe(false);
  });
});
