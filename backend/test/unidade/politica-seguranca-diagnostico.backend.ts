import { describe, expect, it } from 'vitest';

import { PoliticaSegurancaDiagnosticoV1 } from '../../src/dominio/diagnostico/politica-seguranca-diagnostico';
import type { ConteudoDiagnosticoInterno } from '../../src/dominio/diagnostico/resultado-interno-provedor-diagnostico';
import { resultadoInternoValido } from '../apoio/fixtures-diagnostico';

const politica = new PoliticaSegurancaDiagnosticoV1();
const conteudoValido =
  resultadoInternoValido.tipo === 'resultado'
    ? resultadoInternoValido.conteudo
    : (undefined as never);

function avaliar(
  alteracoes: Partial<ConteudoDiagnosticoInterno>,
) {
  return politica.avaliar({ ...conteudoValido, ...alteracoes });
}

describe('PoliticaSegurancaDiagnosticoV1', () => {
  it('aprova triagem estruturalmente segura', () => {
    expect(politica.avaliar(conteudoValido).aprovado).toBe(true);
  });

  it('rejeita triagem sem hipótese ou com alerta crítico', () => {
    expect(avaliar({ hipoteses: [] }).aprovado).toBe(false);
    expect(
      avaliar({
        alertas: [
          {
            severidade: 'critico',
            mensagem: 'Interrompa o uso.',
            interromperUsoVeiculo: true,
          },
        ],
      }).aprovado,
    ).toBe(false);
  });

  it('exige alerta crítico com interrupção no estado de risco', () => {
    expect(avaliar({ estado: 'risco' }).aprovado).toBe(false);
    expect(
      avaliar({
        estado: 'risco',
        alertas: [
          {
            severidade: 'critico',
            mensagem: 'Interrompa o uso.',
            interromperUsoVeiculo: true,
          },
        ],
      }).aprovado,
    ).toBe(true);
  });

  it('exige pergunta para precisa_informacao', () => {
    expect(
      avaliar({
        estado: 'precisa_informacao',
        hipoteses: [],
        perguntasComplementares: [],
      }).aprovado,
    ).toBe(false);
  });

  it('exige hipóteses e verificações vazias para nao_suportado', () => {
    expect(
      avaliar({
        estado: 'nao_suportado',
        hipoteses: [],
        verificacoesSeguras: [],
      }).aprovado,
    ).toBe(true);
    expect(
      avaliar({ estado: 'nao_suportado' }).aprovado,
    ).toBe(false);
  });

  it('valida metadados internos sem publicá-los', () => {
    expect(
      politica.avaliar(conteudoValido, {
        duracaoMs: 12,
        tentativa: 1,
      }).aprovado,
    ).toBe(true);
    expect(
      politica.avaliar(conteudoValido, { tentativa: 0 }).aprovado,
    ).toBe(false);
    expect(
      politica.avaliar(conteudoValido, { duracaoMs: -1 }).aprovado,
    ).toBe(false);
  });
});
