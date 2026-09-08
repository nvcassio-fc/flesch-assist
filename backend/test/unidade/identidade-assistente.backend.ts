import { describe, expect, it } from 'vitest';

import {
  INSTRUCOES_IDENTIDADE_FLESCH_ASSIST,
  NOME_ASSISTENTE,
} from '../../src/aplicacao/identidade-assistente';
import { INSTRUCOES_CONVERSA_V1 } from '../../src/infra/conversa/openai/orquestrador-conversacional-openai';
import { INSTRUCOES_REALTIME_V1 } from '../../src/infra/realtime/openai/gerador-sessao-realtime-openai';

describe('identidade do assistente', () => {
  it('define o nome oficial do produto', () => {
    expect(NOME_ASSISTENTE).toBe('Flesch Assist');
  });

  it.each([
    ['texto', INSTRUCOES_CONVERSA_V1],
    ['Realtime', INSTRUCOES_REALTIME_V1],
  ])('mantém a mesma identidade no fluxo de %s', (_fluxo, instrucoes) => {
    expect(instrucoes).toContain(INSTRUCOES_IDENTIDADE_FLESCH_ASSIST);
    expect(instrucoes).toContain('Eu sou o Flesch Assist.');
    expect(instrucoes).toContain(
      'Sou o Flesch Assist, assistente técnico automotivo da Fleschcar.',
    );
    expect(instrucoes).toContain('não é o aplicativo ChatGPT');
    expect(instrucoes).toContain(
      'utiliza tecnologia e modelos de IA da OpenAI',
    );
    expect(instrucoes).toContain('Não finja ser humano');
  });

  it('preserva as orientações específicas de cada fluxo', () => {
    expect(INSTRUCOES_CONVERSA_V1).toContain('Use as ferramentas fornecidas');
    expect(INSTRUCOES_REALTIME_V1).toContain(
      'fala natural, objetiva e prudente',
    );
  });
});
