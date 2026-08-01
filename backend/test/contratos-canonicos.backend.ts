import { describe, expect, it } from 'vitest';

import {
  type SolicitacaoDiagnosticoV1,
  validarSolicitacaoDiagnosticoV1,
  VERSAO_CONTRATO_DIAGNOSTICO_V1,
} from '@flesch/contracts/diagnostico/v1';

function criarSolicitacaoValida(): SolicitacaoDiagnosticoV1 {
  return {
    versao: VERSAO_CONTRATO_DIAGNOSTICO_V1,
    sessaoId: 'sessao-backend-teste',
    execucaoId: 'execucao-backend-teste',
    pergunta: 'O veículo apresenta uma falha durante a aceleração.',
    contexto: {
      idioma: 'pt-BR',
      agora: '2026-07-30T18:00:00-03:00',
      origem: 'texto',
    },
  };
}

describe('contratos canônicos de diagnóstico V1', () => {
  it('resolve a versão diretamente da fronteira pública da raiz', () => {
    expect(VERSAO_CONTRATO_DIAGNOSTICO_V1).toBe('1.0');
  });

  it('executa o validador canônico dentro do ambiente Node', () => {
    expect(
      validarSolicitacaoDiagnosticoV1(criarSolicitacaoValida()),
    ).toMatchObject({
      valido: true,
    });
  });
});
