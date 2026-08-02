import { describe, expect, it, vi } from 'vitest';

import {
  criarContextoGlobal,
  transformarContextoGlobal,
} from '../../types/ferramentas/contexto-global';
import { Ferramenta } from '../../types/ferramentas/ferramenta';
import { PlanoDeExecucao } from '../../types/ferramentas/plano-de-execucao';
import { criarRespostaConversa } from '../../types/resposta-assistente';
import { executarPlano } from '../ferramentas/executor-de-plano';
import { criarPlanoDeExecucao } from '../ferramentas/planejador-de-execucao';
import { criarRegistroDeFerramentas } from '../ferramentas/registro-de-ferramentas';
import { rotearIntencao } from '../ferramentas/roteador-de-intencoes';

type Argumentos = Readonly<Record<string, unknown>>;

function criarFerramenta(
  id: string,
  executar = vi.fn(async () =>
    criarRespostaConversa({
      texto: `Resposta de ${id}.`,
      textoFalado: `Resposta de ${id}.`,
    })
  )
): Ferramenta<Argumentos> {
  return {
    metadados: Object.freeze({
      id,
      nome: id,
      descricao: `Ferramenta ${id}`,
      categoria: 'sistema',
      prioridade: 1,
      confirmacao: 'nunca',
      funcionaOffline: true,
      dependeDeBackend: false,
      usaIA: false,
    }),
    executar,
  };
}

describe('ContextoGlobal', () => {
  it('normaliza a entrada e congela o contexto', () => {
    const contexto = criarContextoGlobal({
      textoOriginal: '  Minha Agenda HOJE  ',
      origem: 'voz',
      sessaoId: 'sessao-1',
      agora: '2026-07-30T12:00:00.000-03:00',
      estadoConversacional: { tipo: 'teste' },
    });

    expect(contexto).toMatchObject({
      sessaoId: 'sessao-1',
      textoOriginal: '  Minha Agenda HOJE  ',
      textoNormalizado: 'minha agenda hoje',
      origem: 'voz',
      idioma: 'pt-BR',
      agora: '2026-07-30T12:00:00.000-03:00',
    });
    expect(Object.isFrozen(contexto)).toBe(true);
    expect(Object.isFrozen(contexto.estadoConversacional)).toBe(true);
    expect(() => {
      (contexto as { textoOriginal: string }).textoOriginal = 'alterado';
    }).toThrow();
  });

  it('transforma criando outro contexto sem alterar o anterior', () => {
    const anterior = criarContextoGlobal({
      textoOriginal: 'agenda',
      sessaoId: 'sessao-1',
    });
    const transformado = transformarContextoGlobal(anterior, {
      textoOriginal: '  AGENDAR Dentista  ',
    });

    expect(transformado).not.toBe(anterior);
    expect(transformado.execucaoId).toBe(anterior.execucaoId);
    expect(transformado.textoNormalizado).toBe('agendar dentista');
    expect(anterior.textoOriginal).toBe('agenda');
    expect(anterior.textoNormalizado).toBe('agenda');
    expect(Object.isFrozen(transformado)).toBe(true);
  });
});

describe('RegistroDeFerramentas', () => {
  it('registra, lista e recupera ferramentas', () => {
    const agenda = criarFerramenta('agenda');
    const conversa = criarFerramenta('conversa');
    const registro = criarRegistroDeFerramentas([agenda, conversa]);

    expect(registro.obter('agenda')).toBe(agenda);
    expect(registro.obter('inexistente')).toBeUndefined();
    expect(registro.listar()).toEqual([agenda, conversa]);
    expect(Object.isFrozen(registro.listar())).toBe(true);
  });

  it('rejeita identificadores duplicados', () => {
    expect(() =>
      criarRegistroDeFerramentas([
        criarFerramenta('agenda'),
        criarFerramenta('agenda'),
      ])
    ).toThrow('Ferramenta duplicada no registro: agenda.');
  });
});

describe('RoteadorDeIntencoes', () => {
  it.each([
    ['', 'conversa', 'entrada_vazia'],
    ['opção 2 para agenda', 'agenda', 'selecionar_cancelamento'],
    ['pode cancelar', 'agenda', 'confirmar_cancelamento'],
    ['não cancelar', 'agenda', 'desistir_cancelamento'],
    ['cancelar agenda de hoje às 14h', 'agenda', 'preparar_cancelamento'],
    ['agendar dentista hoje às 9h', 'agenda', 'criar'],
    ['mostrar agenda de hoje', 'agenda', 'listar'],
    ['diagnosticar problema no carro', 'diagnostico', 'analisar'],
    ['meu motor esta falhando', 'diagnostico', 'analisar'],
    ['acendeu uma luz no painel', 'diagnostico', 'analisar'],
    ['pesquisar falha técnica', 'conversa', 'pesquisa_provisoria'],
    ['acenda a luz', 'conversa', 'comando_desconhecido'],
  ])(
    'roteia "%s" para %s:%s',
    (texto, ferramenta, acao) => {
      const decisao = rotearIntencao(
        criarContextoGlobal({ textoOriginal: texto })
      );

      expect(decisao).toMatchObject({ ferramenta, acao });
    }
  );

  it('preserva a prioridade da seleção e do cancelamento', () => {
    expect(
      rotearIntencao(
        criarContextoGlobal({
          textoOriginal: 'opção 2 para cancelar na agenda',
        })
      ).acao
    ).toBe('selecionar_cancelamento');

    expect(
      rotearIntencao(
        criarContextoGlobal({
          textoOriginal: 'cancelar e agendar compromisso hoje',
        })
      ).acao
    ).toBe('preparar_cancelamento');
  });
  it('preserva a prioridade da agenda sobre o diagnostico', () => {
    expect(
      rotearIntencao(
        criarContextoGlobal({
          textoOriginal: 'agendar diagnostico do carro amanha',
        })
      )
    ).toMatchObject({ ferramenta: 'agenda', acao: 'criar' });
  });
});

describe('Planejador e ExecutorDePlano', () => {
  it('planeja e executa exatamente uma etapa', async () => {
    const executar = vi.fn(async () =>
      criarRespostaConversa({
        texto: 'Conteúdo visual.',
        textoFalado: 'Conteúdo falado.',
      })
    );
    const ferramenta = criarFerramenta('conversa', executar);
    const registro = criarRegistroDeFerramentas([ferramenta]);
    const contexto = criarContextoGlobal({
      textoOriginal: 'teste',
    });
    const plano = criarPlanoDeExecucao(
      {
        tipo: 'ferramenta',
        ferramenta: 'conversa',
        acao: 'teste',
        argumentos: {},
        origem: 'regra-local',
      },
      contexto
    );

    await expect(
      executarPlano(plano, contexto, registro)
    ).resolves.toEqual({
      tipo: 'conversa',
      texto: 'Conteúdo visual.',
      textoFalado: 'Conteúdo falado.',
      erro: false,
    });
    expect(plano.etapas).toHaveLength(1);
    expect(executar).toHaveBeenCalledOnce();
  });

  it.each([0, 2])(
    'rejeita explicitamente plano com %s etapas',
    async (quantidade) => {
      const contexto = criarContextoGlobal({
        textoOriginal: 'teste',
      });
      const etapa = {
        id: 'etapa-1',
        ferramenta: 'conversa',
        acao: 'teste',
        argumentos: {},
        dependeDe: [],
        requerConfirmacao: false,
      } as const;
      const plano = {
        id: 'plano-invalido',
        objetivo: 'teste',
        estrategia: 'sequencial',
        etapas: Array.from({ length: quantidade }, () => etapa),
      } as PlanoDeExecucao;

      await expect(
        executarPlano(
          plano,
          contexto,
          criarRegistroDeFerramentas([criarFerramenta('conversa')])
        )
      ).rejects.toThrow('aceita exatamente uma etapa');
    }
  );

  it('rejeita ferramenta ausente no registro', async () => {
    const contexto = criarContextoGlobal({
      textoOriginal: 'teste',
    });
    const plano = criarPlanoDeExecucao(
      {
        tipo: 'ferramenta',
        ferramenta: 'ausente',
        acao: 'teste',
        argumentos: {},
        origem: 'regra-local',
      },
      contexto
    );

    await expect(
      executarPlano(
        plano,
        contexto,
        criarRegistroDeFerramentas([])
      )
    ).rejects.toThrow('Ferramenta não registrada: ausente.');
  });
});
