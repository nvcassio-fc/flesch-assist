import { describe, expect, it } from 'vitest';

import {
  criarConfiguracaoProvedorDiagnosticoOpenAI,
  ESFORCO_RACIOCINIO_DIAGNOSTICO_PADRAO,
  MAX_OUTPUT_TOKENS_DIAGNOSTICO_PADRAO,
  MODELO_DIAGNOSTICO_OPENAI_PADRAO,
} from '../../../src/infra/diagnostico/openai/configuracao-provedor-openai';

const segredoValido = 's'.repeat(32);

describe('configuração do provedor OpenAI', () => {
  it('aplica padrões seguros e configuráveis', () => {
    const configuracao =
      criarConfiguracaoProvedorDiagnosticoOpenAI({
        apiKey: 'chave-de-teste',
        segredoSafetyIdentifier: segredoValido,
      });

    expect(configuracao).toEqual({
      apiKey: 'chave-de-teste',
      segredoSafetyIdentifier: segredoValido,
      modelo: MODELO_DIAGNOSTICO_OPENAI_PADRAO,
      maxOutputTokens: MAX_OUTPUT_TOKENS_DIAGNOSTICO_PADRAO,
      esforcoRaciocinio:
        ESFORCO_RACIOCINIO_DIAGNOSTICO_PADRAO,
    });
    expect(configuracao.maxOutputTokens).toBe(8_000);
  });

  it('aceita modelo, limite e esforço definidos pela composição', () => {
    const configuracao =
      criarConfiguracaoProvedorDiagnosticoOpenAI({
        apiKey: 'chave-de-teste',
        segredoSafetyIdentifier: segredoValido,
        modelo: 'modelo-de-avaliacao',
        maxOutputTokens: 12_000,
        esforcoRaciocinio: 'medium',
      });

    expect(configuracao.modelo).toBe('modelo-de-avaliacao');
    expect(configuracao.maxOutputTokens).toBe(12_000);
    expect(configuracao.esforcoRaciocinio).toBe('medium');
  });

  it.each([
    {
      apiKey: '',
      segredoSafetyIdentifier: segredoValido,
    },
    {
      apiKey: 'chave-de-teste',
      segredoSafetyIdentifier: 'curto',
    },
    {
      apiKey: 'chave-de-teste',
      segredoSafetyIdentifier: segredoValido,
      maxOutputTokens: 0,
    },
  ])('rejeita configuração inválida sem expor segredos', (opcoes) => {
    expect(() =>
      criarConfiguracaoProvedorDiagnosticoOpenAI(opcoes),
    ).toThrow();
  });
});
