import { describe, expect, it } from 'vitest';

import { adaptarRespostaDaAgenda } from '../adaptadores/adaptador-agenda';
import { criarRespostaConversa } from '../../types/resposta-assistente';
import {
  ItemAgenda,
  ResultadoAgenda,
} from '../../types/resultado-agenda';

const consulta: ItemAgenda = {
  id: 'evento-1',
  titulo: 'Consulta médica',
  inicio: '2026-07-29T14:00:00-03:00',
  horario: '14:00',
};

const reuniao: ItemAgenda = {
  id: 'evento-2',
  titulo: 'Reunião',
  inicio: '2026-07-29T09:00:00-03:00',
  horario: '09:00',
};

function resultado(
  dados: Partial<ResultadoAgenda> &
    Pick<ResultadoAgenda, 'operacao' | 'estado'>
): ResultadoAgenda {
  return {
    eventos: [],
    texto: 'Conteúdo visual completo que não deve ser falado.',
    ...dados,
  };
}

describe('RespostaAssistente', () => {
  it('exige texto visual e falado explicitamente', () => {
    expect(
      criarRespostaConversa({
        texto: 'Detalhes exibidos na tela.',
        textoFalado: 'Resposta curta.',
      })
    ).toEqual({
      tipo: 'conversa',
      texto: 'Detalhes exibidos na tela.',
      textoFalado: 'Resposta curta.',
      erro: false,
    });
  });

  it('marca erro de conversa somente de forma explícita', () => {
    const resposta = criarRespostaConversa({
      texto: 'Não consegui processar.',
      textoFalado: 'Não consegui processar.',
      erro: true,
    });

    expect(resposta.erro).toBe(true);
  });

  it.each([
    [
      'listagem vazia',
      resultado({ operacao: 'listar', estado: 'vazio' }),
      'Você não tem compromissos hoje.',
    ],
    [
      'listagem com um evento',
      resultado({
        operacao: 'listar',
        estado: 'sucesso',
        eventos: [consulta],
      }),
      'Você tem um compromisso hoje: Consulta médica, às duas da tarde.',
    ],
    [
      'listagem com vários eventos',
      resultado({
        operacao: 'listar',
        estado: 'sucesso',
        eventos: [reuniao, consulta],
      }),
      'Você tem dois compromissos hoje. Mostrei os detalhes na tela.',
    ],
    [
      'erro de listagem',
      resultado({ operacao: 'listar', estado: 'erro' }),
      'Não consegui acessar sua agenda.',
    ],
    [
      'criação concluída',
      resultado({
        operacao: 'criar',
        estado: 'sucesso',
        eventos: [consulta],
      }),
      'Agendei Consulta médica para 29 de julho, às duas da tarde.',
    ],
    [
      'criação com entrada inválida',
      resultado({ operacao: 'criar', estado: 'entrada_invalida' }),
      'Esse horário não é válido. Informe um horário entre zero e vinte e três horas e cinquenta e nove minutos.',
    ],
    [
      'erro de criação',
      resultado({ operacao: 'criar', estado: 'erro' }),
      'Não consegui criar o compromisso.',
    ],
    [
      'horário sem evento e com alternativas',
      resultado({
        operacao: 'preparar_cancelamento',
        estado: 'nao_encontrado',
        eventos: [reuniao, consulta],
      }),
      'Não encontrei compromisso nesse horário. Mostrei os outros compromissos na tela.',
    ],
    [
      'horário sem evento em dia vazio',
      resultado({
        operacao: 'preparar_cancelamento',
        estado: 'nao_encontrado',
      }),
      'Não encontrei nenhum compromisso nesse dia.',
    ],
    [
      'seleção entre eventos no mesmo horário',
      resultado({
        operacao: 'preparar_cancelamento',
        estado: 'selecao',
        eventos: [reuniao, consulta],
      }),
      'Encontrei dois compromissos nesse horário. Veja as opções na tela e diga o número desejado.',
    ],
    [
      'confirmação de evento encontrado',
      resultado({
        operacao: 'preparar_cancelamento',
        estado: 'confirmacao',
        eventos: [consulta],
      }),
      'Encontrei Consulta médica das duas da tarde. Confirma o cancelamento?',
    ],
    [
      'entrada inválida no cancelamento',
      resultado({
        operacao: 'preparar_cancelamento',
        estado: 'entrada_invalida',
      }),
      'Não consegui identificar um horário válido. Diga o horário do compromisso que você deseja cancelar.',
    ],
    [
      'erro ao preparar cancelamento',
      resultado({
        operacao: 'preparar_cancelamento',
        estado: 'erro',
      }),
      'Não consegui consultar esse compromisso.',
    ],
    [
      'seleção sem pendência',
      resultado({
        operacao: 'selecionar_cancelamento',
        estado: 'sem_pendencia',
      }),
      'Não há compromissos aguardando sua escolha.',
    ],
    [
      'opção inválida',
      resultado({
        operacao: 'selecionar_cancelamento',
        estado: 'opcao_invalida',
        eventos: [reuniao, consulta],
      }),
      'Essa opção não é válida. Diga um dos números mostrados na tela.',
    ],
    [
      'confirmação após escolha',
      resultado({
        operacao: 'selecionar_cancelamento',
        estado: 'confirmacao',
        eventos: [consulta],
      }),
      'Você escolheu Consulta médica das duas da tarde. Confirma o cancelamento?',
    ],
    [
      'confirmação sem pendência',
      resultado({
        operacao: 'confirmar_cancelamento',
        estado: 'sem_pendencia',
      }),
      'Não há cancelamento aguardando confirmação.',
    ],
    [
      'cancelamento concluído',
      resultado({
        operacao: 'confirmar_cancelamento',
        estado: 'sucesso',
        eventos: [consulta],
      }),
      'Cancelei o compromisso Consulta médica.',
    ],
    [
      'erro ao cancelar',
      resultado({
        operacao: 'confirmar_cancelamento',
        estado: 'erro',
      }),
      'Não consegui cancelar o compromisso.',
    ],
    [
      'desistência sem pendência',
      resultado({
        operacao: 'desistir_cancelamento',
        estado: 'sem_pendencia',
      }),
      'Não há cancelamento em andamento.',
    ],
    [
      'desistência concluída',
      resultado({
        operacao: 'desistir_cancelamento',
        estado: 'sucesso',
      }),
      'Tudo bem. Não cancelei nenhum compromisso.',
    ],
  ])('define fala própria para %s', (_cenario, entrada, fala) => {
    const resposta = adaptarRespostaDaAgenda(entrada);

    expect(resposta.textoFalado).toBe(fala);
    expect(resposta.texto).toBe(entrada.texto);
    expect(resposta.textoFalado).not.toBe(entrada.texto);
  });

  it('marca semanticamente um erro proveniente da agenda', () => {
    const resposta = adaptarRespostaDaAgenda(
      resultado({
        operacao: 'listar',
        estado: 'erro',
      })
    );

    expect(resposta.erro).toBe(true);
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
    expect(resposta.textoFalado).toBe(
      'Você tem zero compromissos hoje. Mostrei os detalhes na tela.'
    );
  });
});
