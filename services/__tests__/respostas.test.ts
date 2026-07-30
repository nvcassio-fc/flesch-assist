import { describe, expect, it } from 'vitest';

import { adaptarRespostaDaAgenda } from '../adaptadores/adaptador-agenda';
import { criarRespostaConversa } from '../../types/resposta-assistente';
import { ResultadoAgenda } from '../../types/resultado-agenda';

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
    const resultado: ResultadoAgenda = {
      operacao: 'criar',
      estado: 'sucesso',
      titulo: 'Compromisso criado',
      eventos: [
        {
          id: 'evento-1',
          titulo: 'Consulta',
          inicio: '2026-07-29T14:00:00-03:00',
          horario: '14:00',
        },
      ],
      texto: 'Evento Consulta agendado com sucesso para 29/07/2026 às 14:00.',
    };

    expect(adaptarRespostaDaAgenda(resultado)).toEqual({
      tipo: 'agenda',
      ...resultado,
      textoFalado: resultado.texto,
      erro: false,
    });
  });

  it('marca semanticamente um erro proveniente da agenda', () => {
    const resposta = adaptarRespostaDaAgenda({
      operacao: 'listar',
      estado: 'erro',
      eventos: [],
      texto: 'Falha sem marcador textual conhecido.',
    });

    expect(resposta.erro).toBe(true);
  });

  it('resume a fala quando a listagem possui vários eventos', () => {
    const resposta = adaptarRespostaDaAgenda({
      operacao: 'listar',
      estado: 'sucesso',
      titulo: 'Agenda de hoje',
      eventos: [
        {
          id: 'evento-1',
          titulo: 'Dentista',
          inicio: '2026-07-29T09:00:00-03:00',
          horario: '09:00',
        },
        {
          id: 'evento-2',
          titulo: 'Reunião',
          inicio: '2026-07-29T14:00:00-03:00',
          horario: '14:00',
        },
      ],
      texto: 'Texto visual detalhado.',
    });

    expect(resposta.textoFalado).toBe(
      'Você tem 2 compromissos hoje. Eu mostrei os detalhes na tela.'
    );
  });

  it('não interpreta o texto para reconstruir eventos', () => {
    const resposta = adaptarRespostaDaAgenda({
      operacao: 'listar',
      estado: 'sucesso',
      eventos: [],
      texto: 'Hoje você tem: Evento inventado às 23:59.',
    });

    expect(resposta.eventos).toEqual([]);
    expect(resposta.titulo).toBeUndefined();
  });
});
