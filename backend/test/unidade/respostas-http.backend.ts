import type { CodigoErroDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';
import { describe, expect, it } from 'vitest';

import { criarRespostaErroDiagnostico } from '../../src/aplicacao/diagnostico/respostas-diagnostico';
import {
  prepararRespostaDiagnosticoParaEnvio,
  statusHttpDaRespostaDiagnostico,
} from '../../src/http/respostas-http';

describe('respostas HTTP de diagnóstico', () => {
  it.each<[
    CodigoErroDiagnosticoV1,
    number,
  ]>([
    ['REQUISICAO_INVALIDA', 422],
    ['SERVICO_INDISPONIVEL', 503],
    ['TEMPO_LIMITE', 504],
    ['LIMITE_ATINGIDO', 429],
    ['RESPOSTA_INVALIDA', 502],
    ['ERRO_INTERNO', 500],
  ])('mapeia %s para HTTP %s', (codigo, status) => {
    expect(
      statusHttpDaRespostaDiagnostico(
        criarRespostaErroDiagnostico(
          codigo,
          'Mensagem válida.',
          false,
          'correlacao-1',
        ),
      ),
    ).toBe(status);
  });

  it('não permite que CANCELADO atravesse a fronteira do backend', () => {
    const resposta = prepararRespostaDiagnosticoParaEnvio(
      criarRespostaErroDiagnostico(
        'CANCELADO',
        'Cancelado.',
        false,
        'correlacao-1',
      ),
      'correlacao-1',
    );

    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) {
      expect(resposta.erro.codigo).toBe('ERRO_INTERNO');
    }
  });
});
