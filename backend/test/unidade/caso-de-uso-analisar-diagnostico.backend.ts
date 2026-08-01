import { describe, expect, it, vi } from 'vitest';

import {
  CasoDeUsoAnalisarDiagnostico,
  ErroExecucaoDiagnosticoCancelada,
  type RelogioDiagnostico,
} from '../../src/aplicacao/diagnostico/caso-de-uso-analisar-diagnostico';
import { PoliticaSegurancaDiagnosticoV1 } from '../../src/dominio/diagnostico/politica-seguranca-diagnostico';
import type { FalhaInternaProvedorDiagnostico } from '../../src/dominio/diagnostico/resultado-interno-provedor-diagnostico';
import {
  resultadoInternoValido,
  solicitacaoValida,
} from '../apoio/fixtures-diagnostico';
import { ProvedorDiagnosticoControlado } from '../apoio/provedor-diagnostico-controlado';

const politica = new PoliticaSegurancaDiagnosticoV1();

function criarRelogio(): RelogioDiagnostico {
  const tempos = [100, 150];
  return {
    agoraIso: () => '2026-08-01T15:00:00.000Z',
    agoraMonotonicoMs: () => tempos.shift() ?? 150,
  };
}

describe('CasoDeUsoAnalisarDiagnostico', () => {
  it('constrói e valida o contrato público sem expor metadados internos', async () => {
    const provedor = new ProvedorDiagnosticoControlado();
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
      1_000,
      criarRelogio(),
    );

    const resposta = await casoDeUso.executar(solicitacaoValida, {
      idCorrelacao: 'correlacao-1',
    });

    expect(provedor.chamadas).toBe(1);
    expect(resposta.sucesso).toBe(true);
    if (resposta.sucesso) {
      expect(resposta.resultado.metadados).toEqual({
        idCorrelacao: 'correlacao-1',
        geradoEm: '2026-08-01T15:00:00.000Z',
        duracaoMs: 50,
        versaoPoliticaSeguranca: 'seguranca-diagnostico-v1',
      });
      expect(resposta.resultado.metadados).not.toHaveProperty(
        'tentativa',
      );
      expect(resposta.resultado.metadados?.duracaoMs).not.toBe(125);
    }
  });

  it.each<[
    FalhaInternaProvedorDiagnostico,
    string,
  ]>([
    ['servico_indisponivel', 'SERVICO_INDISPONIVEL'],
    ['limite_atingido', 'LIMITE_ATINGIDO'],
    ['resposta_invalida', 'RESPOSTA_INVALIDA'],
    ['erro_interno', 'ERRO_INTERNO'],
  ])('mapeia a falha interna %s sem retry', async (falha, codigo) => {
    const provedor = new ProvedorDiagnosticoControlado(async () => ({
      tipo: 'falha',
      falha,
      recuperavel: falha !== 'erro_interno',
      metadados: { tentativa: 1 },
    }));
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
    );

    const resposta = await casoDeUso.executar(solicitacaoValida, {
      idCorrelacao: 'correlacao-1',
    });

    expect(provedor.chamadas).toBe(1);
    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) {
      expect(resposta.erro.codigo).toBe(codigo);
    }
  });

  it('rejeita resultado que viola a política de segurança', async () => {
    const provedor = new ProvedorDiagnosticoControlado(async () => {
      if (resultadoInternoValido.tipo !== 'resultado') {
        throw new Error('Fixture inválida.');
      }
      return {
        ...resultadoInternoValido,
        conteudo: {
          ...resultadoInternoValido.conteudo,
          estado: 'risco',
          alertas: [],
        },
      };
    });
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
    );

    const resposta = await casoDeUso.executar(solicitacaoValida, {
      idCorrelacao: 'correlacao-1',
    });

    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) {
      expect(resposta.erro.codigo).toBe('RESPOSTA_INVALIDA');
    }
  });

  it('aborta uma única chamada e produz TEMPO_LIMITE no deadline', async () => {
    vi.useFakeTimers();
    let sinalAbortado = false;
    const provedor = new ProvedorDiagnosticoControlado(
      async (_solicitacao, contexto) =>
        new Promise(() => {
          contexto.sinal.addEventListener(
            'abort',
            () => {
              sinalAbortado = true;
            },
            { once: true },
          );
        }),
    );
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
      50,
    );

    const promessa = casoDeUso.executar(solicitacaoValida, {
      idCorrelacao: 'correlacao-1',
    });
    await vi.advanceTimersByTimeAsync(51);
    const resposta = await promessa;
    vi.useRealTimers();

    expect(provedor.chamadas).toBe(1);
    expect(sinalAbortado).toBe(true);
    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) {
      expect(resposta.erro.codigo).toBe('TEMPO_LIMITE');
    }
  });

  it('propaga cancelamento externo sem construir resposta pública', async () => {
    const controlador = new AbortController();
    let resolverResultado:
      | ((resultado: typeof resultadoInternoValido) => void)
      | undefined;
    const provedor = new ProvedorDiagnosticoControlado(
      async () =>
        new Promise((resolve) => {
          resolverResultado = resolve;
        }),
    );
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
    );
    const promessa = casoDeUso.executar(solicitacaoValida, {
      idCorrelacao: 'correlacao-1',
      sinal: controlador.signal,
    });

    controlador.abort();
    await expect(promessa).rejects.toBeInstanceOf(
      ErroExecucaoDiagnosticoCancelada,
    );
    resolverResultado?.(resultadoInternoValido);
    await Promise.resolve();

    expect(provedor.chamadas).toBe(1);
  });

  it('não chama o provedor quando o sinal já está cancelado', async () => {
    const controlador = new AbortController();
    controlador.abort();
    const provedor = new ProvedorDiagnosticoControlado();
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
    );

    await expect(
      casoDeUso.executar(solicitacaoValida, {
        idCorrelacao: 'correlacao-1',
        sinal: controlador.signal,
      }),
    ).rejects.toBeInstanceOf(ErroExecucaoDiagnosticoCancelada);
    expect(provedor.chamadas).toBe(0);
  });

  it('preserva TEMPO_LIMITE quando o provedor rejeita ao ser abortado', async () => {
    vi.useFakeTimers();
    const provedor = new ProvedorDiagnosticoControlado(
      async (_solicitacao, contexto) =>
        new Promise((_resolve, reject) => {
          contexto.sinal.addEventListener(
            'abort',
            () => reject(new DOMException('Abortado.', 'AbortError')),
            { once: true },
          );
        }),
    );
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
      50,
    );

    const promessa = casoDeUso.executar(solicitacaoValida, {
      idCorrelacao: 'correlacao-1',
    });
    await vi.advanceTimersByTimeAsync(51);
    const resposta = await promessa;
    vi.useRealTimers();

    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) {
      expect(resposta.erro.codigo).toBe('TEMPO_LIMITE');
    }
    expect(provedor.chamadas).toBe(1);
  });

  it('converte exceção inesperada do provedor em ERRO_INTERNO', async () => {
    const provedor = new ProvedorDiagnosticoControlado(async () => {
      throw new Error('Falha confidencial do provedor.');
    });
    const casoDeUso = new CasoDeUsoAnalisarDiagnostico(
      provedor,
      politica,
    );

    const resposta = await casoDeUso.executar(solicitacaoValida, {
      idCorrelacao: 'correlacao-1',
    });

    expect(provedor.chamadas).toBe(1);
    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) {
      expect(resposta.erro.codigo).toBe('ERRO_INTERNO');
      expect(resposta.erro.mensagem).not.toContain('confidencial');
    }
  });
});
