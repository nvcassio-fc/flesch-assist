import { describe, expect, it } from 'vitest';

import { ProvedorDiagnosticoFalso } from '../../src/infra/diagnostico/provedor-diagnostico-falso';
import { solicitacaoValida } from '../apoio/fixtures-diagnostico';

describe('ProvedorDiagnosticoFalso', () => {
  it('retorna resultado interno determinístico sem contrato HTTP', async () => {
    const provedor = new ProvedorDiagnosticoFalso();
    const resultado = await provedor.analisar(
      {
        ...solicitacaoValida,
        pergunta: 'conteúdo que não deve ser ecoado',
      },
      {
        idCorrelacao: 'correlacao-1',
        sinal: new AbortController().signal,
      },
    );

    expect(resultado.tipo).toBe('resultado');
    expect(resultado).not.toHaveProperty('sucesso');
    expect(JSON.stringify(resultado)).not.toContain(
      'conteúdo que não deve ser ecoado',
    );
    expect(resultado.metadados).toEqual({
      duracaoMs: 0,
      tentativa: 1,
    });
  });

  it('respeita sinal previamente cancelado', async () => {
    const controlador = new AbortController();
    controlador.abort();

    await expect(
      new ProvedorDiagnosticoFalso().analisar(solicitacaoValida, {
        idCorrelacao: 'correlacao-1',
        sinal: controlador.signal,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
