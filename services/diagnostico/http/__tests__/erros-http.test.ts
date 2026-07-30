import { describe, expect, it } from 'vitest';

import {
  criarErroPortaDiagnostico,
  mapearStatusHttpParaErro,
} from '../erros-http';

function codigo(status: number) {
  const resposta = mapearStatusHttpParaErro(status, 'execucao-1');
  return resposta.sucesso ? undefined : resposta.erro.codigo;
}

describe('mapeamento HTTP da porta de diagnóstico', () => {
  it.each([400, 413, 422])(
    'mapeia HTTP %s para requisição inválida',
    (status) => {
      expect(codigo(status)).toBe('REQUISICAO_INVALIDA');
    },
  );

  it.each([408, 504])('mapeia HTTP %s para timeout', (status) => {
    expect(codigo(status)).toBe('TEMPO_LIMITE');
  });

  it('mapeia 429 para limite atingido sem retry automático', () => {
    const resposta = mapearStatusHttpParaErro(429);

    expect(resposta).toMatchObject({
      sucesso: false,
      erro: {
        codigo: 'LIMITE_ATINGIDO',
        podeTentarNovamente: false,
      },
    });
  });

  it.each([401, 403])(
    'mapeia HTTP %s para indisponibilidade de autenticação',
    (status) => {
      const resposta = mapearStatusHttpParaErro(status);
      expect(resposta).toMatchObject({
        sucesso: false,
        erro: {
          codigo: 'SERVICO_INDISPONIVEL',
          podeTentarNovamente: false,
        },
      });
    },
  );

  it('marca erros 5xx como repetíveis', () => {
    const resposta = mapearStatusHttpParaErro(503);

    expect(resposta).toMatchObject({
      sucesso: false,
      erro: {
        codigo: 'SERVICO_INDISPONIVEL',
        podeTentarNovamente: true,
      },
    });
  });

  it('inclui correlação sem expor detalhes técnicos', () => {
    expect(
      criarErroPortaDiagnostico(
        'ERRO_INTERNO',
        'Falha segura.',
        false,
        'execucao-1',
      ),
    ).toMatchObject({
      sucesso: false,
      erro: {
        idCorrelacao: 'execucao-1',
        mensagem: 'Falha segura.',
      },
    });
  });
});
