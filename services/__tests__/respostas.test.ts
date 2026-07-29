import { describe, expect, it } from 'vitest';

import { adaptarRespostaDaAgenda } from '../adaptadores/adaptador-agenda';
import { criarRespostaConversa } from '../../types/resposta-assistente';

describe('RespostaAssistente', () => {
  it('cria resposta de conversa preservando o texto falado', () => {
    const texto = 'Desculpe, ainda não entendi esse comando.';

    expect(criarRespostaConversa(texto)).toEqual({
      tipo: 'conversa',
      texto,
      textoFalado: texto,
      erro: false,
    });
  });

  it('marca semanticamente um erro de conversa', () => {
    const resposta = criarRespostaConversa(
      'Não consegui processar esse comando agora.'
    );

    expect(resposta.erro).toBe(true);
  });

  it('adapta resposta da agenda preservando o texto falado', () => {
    const texto = 'Hoje você tem: Consulta às 14:00.';

    expect(adaptarRespostaDaAgenda(texto)).toEqual({
      tipo: 'agenda',
      texto,
      textoFalado: texto,
      erro: false,
    });
  });

  it('marca semanticamente um erro proveniente da agenda', () => {
    const resposta = adaptarRespostaDaAgenda(
      'Não consegui acessar os compromissos da agenda.'
    );

    expect(resposta.erro).toBe(true);
  });
});
