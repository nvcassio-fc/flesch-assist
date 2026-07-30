import { describe, expect, it, vi } from 'vitest';

import {
  TAMANHO_MAXIMO_RESPOSTA_PADRAO_BYTES,
  TIMEOUT_DIAGNOSTICO_PADRAO_MS,
} from '../configuracao-porta-http';
import { normalizarConfiguracaoPortaDiagnosticoHttp } from '../configuracao-porta-http';
import { criarPortaDiagnosticoHttp } from '../criar-porta-diagnostico-http';
import {
  criarRespostaSucessoTeste,
  criarSolicitacaoTeste,
  respostaJson,
} from './apoio';

function criarProvedor(
  cabecalhos: Readonly<Record<string, string>> = {
    'X-Test-Credential': 'credencial-ficticia',
  },
) {
  return {
    obterCabecalhos: vi.fn().mockResolvedValue(cabecalhos),
  };
}

describe('configuração da porta HTTP', () => {
  it('aplica timeout de 45 segundos e limite de 512 KiB', () => {
    const fetchFalso = vi.fn() as unknown as typeof fetch;
    const configuracao = normalizarConfiguracaoPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example/',
      provedorCredenciais: criarProvedor(),
      fetch: fetchFalso,
    });

    expect(configuracao).toMatchObject({
      urlBase: 'https://diagnostico.example',
      timeoutMs: TIMEOUT_DIAGNOSTICO_PADRAO_MS,
      tamanhoMaximoRespostaBytes:
        TAMANHO_MAXIMO_RESPOSTA_PADRAO_BYTES,
    });
  });

  it('aceita HTTP apenas em localhost', () => {
    const base = {
      provedorCredenciais: criarProvedor(),
      fetch: vi.fn() as unknown as typeof fetch,
    };

    expect(() =>
      normalizarConfiguracaoPortaDiagnosticoHttp({
        ...base,
        urlBase: 'http://127.0.0.1:3000',
      }),
    ).not.toThrow();
    expect(() =>
      normalizarConfiguracaoPortaDiagnosticoHttp({
        ...base,
        urlBase: 'http://diagnostico.example',
      }),
    ).toThrow('HTTPS');
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejeita timeout inválido: %s',
    (timeoutMs) => {
      expect(() =>
        normalizarConfiguracaoPortaDiagnosticoHttp({
          urlBase: 'https://diagnostico.example',
          provedorCredenciais: criarProvedor(),
          timeoutMs,
          fetch: vi.fn() as unknown as typeof fetch,
        }),
      ).toThrow();
    },
  );
});

describe('PortaDiagnosticoHttp', () => {
  it('envia uma única chamada pela rota centralizada', async () => {
    const fetchFalso = vi
      .fn()
      .mockResolvedValue(respostaJson(criarRespostaSucessoTeste()));
    const provedor = criarProvedor({
      'X-Credencial-Teste': 'valor-seguro',
    });
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example/',
      provedorCredenciais: provedor,
      fetch: fetchFalso as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      { sucesso: true },
    );
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(fetchFalso).toHaveBeenCalledWith(
      'https://diagnostico.example/v1/diagnosticos/analisar',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Credencial-Teste': 'valor-seguro',
          'X-Execution-Id': 'execucao-teste',
          'X-Flesch-Client': 'flesch-assist-mobile',
        }),
      }),
    );
    const opcoes = fetchFalso.mock.calls[0][1] as RequestInit;
    expect(opcoes.headers).not.toHaveProperty('Authorization');
    expect(JSON.parse(String(opcoes.body))).toEqual(criarSolicitacaoTeste());
  });

  it('permite que o provedor escolha Authorization sem fixar o esquema', async () => {
    const fetchFalso = vi
      .fn()
      .mockResolvedValue(respostaJson(criarRespostaSucessoTeste()));
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor({
        Authorization: 'Custom credencial-ficticia',
      }),
      fetch: fetchFalso as typeof fetch,
    });

    await porta.analisar(criarSolicitacaoTeste());

    expect(fetchFalso.mock.calls[0][1]?.headers).toMatchObject({
      Authorization: 'Custom credencial-ficticia',
    });
  });

  it.each<Readonly<Record<string, string>>>([
    {},
    { 'Content-Type': 'text/plain' },
    { 'X-Teste': 'valor\r\ninjetado' },
  ])('rejeita credenciais inseguras %#', async (cabecalhos) => {
    const fetchFalso = vi.fn();
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(cabecalhos),
      fetch: fetchFalso as unknown as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: {
          codigo: 'SERVICO_INDISPONIVEL',
          podeTentarNovamente: false,
        },
      },
    );
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('não chama credenciais nem fetch para solicitação inválida', async () => {
    const provedor = criarProvedor();
    const fetchFalso = vi.fn();
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: provedor,
      fetch: fetchFalso as unknown as typeof fetch,
    });

    const resposta = await porta.analisar({
      ...criarSolicitacaoTeste(),
      pergunta: '',
    });

    expect(resposta).toMatchObject({
      sucesso: false,
      erro: { codigo: 'REQUISICAO_INVALIDA' },
    });
    expect(provedor.obterCabecalhos).not.toHaveBeenCalled();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('converte falha do provedor sem iniciar a rede', async () => {
    const fetchFalso = vi.fn();
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: {
        obterCabecalhos: vi.fn().mockRejectedValue(new Error('detalhe secreto')),
      },
      fetch: fetchFalso as unknown as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: {
          codigo: 'SERVICO_INDISPONIVEL',
          podeTentarNovamente: false,
        },
      },
    );
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('preserva erro V1 válido em resposta não 2xx', async () => {
    const erroBackend = {
      sucesso: false,
      erro: {
        versao: '1.0',
        codigo: 'LIMITE_ATINGIDO',
        mensagem: 'Limite atingido.',
        podeTentarNovamente: false,
      },
    };
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      fetch: vi
        .fn()
        .mockResolvedValue(
          respostaJson(erroBackend, 429),
        ) as unknown as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toEqual(
      erroBackend,
    );
  });

  it('rejeita erro discriminado em HTTP 2xx', async () => {
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      fetch: vi
        .fn()
        .mockResolvedValue(
          respostaJson({
            sucesso: false,
            erro: {
              versao: '1.0',
              codigo: 'SERVICO_INDISPONIVEL',
              mensagem: 'Falha.',
              podeTentarNovamente: true,
            },
          }),
        ) as unknown as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: { codigo: 'RESPOSTA_INVALIDA' },
      },
    );
  });

  it('mapeia status quando o corpo de erro é inválido', async () => {
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      fetch: vi
        .fn()
        .mockResolvedValue(new Response('indisponível', { status: 503 })) as
        unknown as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: {
          codigo: 'SERVICO_INDISPONIVEL',
          podeTentarNovamente: true,
        },
      },
    );
  });

  it('converte falha de rede sem retry automático', async () => {
    const fetchFalso = vi
      .fn()
      .mockRejectedValue(new TypeError('Network request failed'));
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      fetch: fetchFalso as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: {
          codigo: 'SERVICO_INDISPONIVEL',
          podeTentarNovamente: true,
        },
      },
    );
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('cancela antes de obter credenciais', async () => {
    const controlador = new AbortController();
    controlador.abort();
    const provedor = criarProvedor();
    const fetchFalso = vi.fn();
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: provedor,
      fetch: fetchFalso as unknown as typeof fetch,
    });

    await expect(
      porta.analisar(criarSolicitacaoTeste(), {
        sinal: controlador.signal,
      }),
    ).resolves.toMatchObject({
      sucesso: false,
      erro: { codigo: 'CANCELADO' },
    });
    expect(provedor.obterCabecalhos).not.toHaveBeenCalled();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('distingue cancelamento durante a chamada', async () => {
    const controlador = new AbortController();
    const fetchFalso = vi.fn(
      () => new Promise<Response>(() => undefined),
    );
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      timeoutMs: 1_000,
      fetch: fetchFalso as unknown as typeof fetch,
    });

    const resultado = porta.analisar(criarSolicitacaoTeste(), {
      sinal: controlador.signal,
    });
    controlador.abort();

    await expect(resultado).resolves.toMatchObject({
      sucesso: false,
      erro: { codigo: 'CANCELADO' },
    });
  });

  it('aplica timeout também quando fetch ignora o sinal', async () => {
    const fetchFalso = vi.fn(
      () => new Promise<Response>(() => undefined),
    );
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      timeoutMs: 10,
      fetch: fetchFalso as unknown as typeof fetch,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: {
          codigo: 'TEMPO_LIMITE',
          podeTentarNovamente: true,
        },
      },
    );
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('ignora resolução tardia depois do timeout', async () => {
    let resolverResposta: ((resposta: Response) => void) | undefined;
    const fetchFalso = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolverResposta = resolve;
        }),
    );
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      timeoutMs: 10,
      fetch: fetchFalso as unknown as typeof fetch,
    });

    const resultado = await porta.analisar(criarSolicitacaoTeste());
    resolverResposta?.(respostaJson(criarRespostaSucessoTeste()));
    await Promise.resolve();

    expect(resultado).toMatchObject({
      sucesso: false,
      erro: { codigo: 'TEMPO_LIMITE' },
    });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('ignora cancelamento posterior à conclusão natural', async () => {
    const controlador = new AbortController();
    const porta = criarPortaDiagnosticoHttp({
      urlBase: 'https://diagnostico.example',
      provedorCredenciais: criarProvedor(),
      fetch: vi
        .fn()
        .mockResolvedValue(
          respostaJson(criarRespostaSucessoTeste()),
        ) as unknown as typeof fetch,
    });

    const resultado = await porta.analisar(criarSolicitacaoTeste(), {
      sinal: controlador.signal,
    });
    controlador.abort();

    expect(resultado).toMatchObject({ sucesso: true });
  });
});
