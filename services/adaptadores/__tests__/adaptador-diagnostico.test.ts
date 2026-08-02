import { describe, expect, it } from 'vitest';

import type {
  EstadoDiagnosticoV1,
  ResultadoDiagnosticoV1,
} from '../../../contracts/diagnostico/v1';
import { adaptarRespostaDiagnostico } from '../adaptador-diagnostico';

function criarResultado(
  estado: EstadoDiagnosticoV1,
): ResultadoDiagnosticoV1 {
  return {
    versao: '1.0',
    estado,
    resumo: `Resumo ${estado}`,
    sintomas: [],
    hipoteses: [],
    perguntasComplementares: [],
    verificacoesSeguras: [],
    alertas: [],
    textoFalado: `Texto falado ${estado}`,
  };
}

describe('adaptarRespostaDiagnostico', () => {
  it.each<EstadoDiagnosticoV1>([
    'precisa_informacao',
    'triagem',
    'risco',
    'nao_suportado',
  ])('preserva integralmente o resultado no estado %s', (estado) => {
    const resultado = criarResultado(estado);

    const resposta = adaptarRespostaDiagnostico({
      sucesso: true,
      resultado,
    });

    expect(resposta).toEqual({
      tipo: 'diagnostico',
      texto: resultado.resumo,
      textoFalado: resultado.textoFalado,
      erro: false,
      estado,
      resultado,
    });
  });

  it('preserva a falha e silencia uma operacao cancelada', () => {
    const erro = {
      versao: '1.0',
      codigo: 'CANCELADO',
      mensagem: 'Operacao cancelada.',
      podeTentarNovamente: false,
    } as const;

    expect(
      adaptarRespostaDiagnostico({ sucesso: false, erro }),
    ).toEqual({
      tipo: 'diagnostico',
      texto: erro.mensagem,
      textoFalado: '',
      erro: true,
      falha: erro,
    });
  });

  it('mantem mensagem falada nas demais falhas operacionais', () => {
    const erro = {
      versao: '1.0',
      codigo: 'SERVICO_INDISPONIVEL',
      mensagem: 'Servico indisponivel.',
      podeTentarNovamente: true,
    } as const;

    expect(
      adaptarRespostaDiagnostico({ sucesso: false, erro }),
    ).toMatchObject({
      texto: erro.mensagem,
      textoFalado: erro.mensagem,
      erro: true,
      falha: erro,
    });
  });
});
