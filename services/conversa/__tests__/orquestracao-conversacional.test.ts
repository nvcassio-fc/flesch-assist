import { describe, expect, it, vi } from 'vitest';

import type {
  EntradaOrquestradorConversacional,
  OrquestradorConversacional,
} from '../../../types/conversa/orquestrador-conversacional';
import type { DefinicaoFerramentaOrquestrador } from '../../../types/ferramentas/definicao-ferramenta-orquestrador';
import { criarContextoGlobal } from '../../../types/ferramentas/contexto-global';
import type { Ferramenta } from '../../../types/ferramentas/ferramenta';
import { criarRespostaConversa } from '../../../types/resposta-assistente';
import { executarTurnoConversacional } from '../executar-turno-conversacional';
import { adaptarChamadaOrquestrada } from '../../ferramentas/adaptar-chamada-orquestrada';
import { criarRegistroDeFerramentas } from '../../ferramentas/registro-de-ferramentas';

const resposta = criarRespostaConversa({
  texto: 'Resultado preservado.',
  textoFalado: 'Resultado preservado.',
});
const ferramenta: Ferramenta<Readonly<Record<string, unknown>>> = {
  metadados: Object.freeze({
    id: 'teste',
    nome: 'Teste',
    descricao: 'Ferramenta controlada.',
    categoria: 'sistema',
    prioridade: 1,
    confirmacao: 'nunca',
    funcionaOffline: true,
    dependeDeBackend: false,
    usaIA: false,
  }),
  executar: vi.fn(async () => resposta),
};
const definicao: DefinicaoFerramentaOrquestrador = Object.freeze({
  nome: 'teste_executar',
  descricao: 'Executa a ferramenta controlada.',
  ferramenta: 'teste',
  acao: 'executar',
  argumentos: Object.freeze({
    tipo: 'object',
    propriedades: Object.freeze({
      valor: Object.freeze({ tipo: 'string', descricao: 'Valor de teste.' }),
    }),
    obrigatorios: Object.freeze(['valor']),
    permitePropriedadesAdicionais: false,
  }),
  localExecucao: 'aplicativo',
  efeito: 'leitura',
  confirmacao: 'nunca',
  disponivelAoOrquestrador: true,
});

function criarRegistro() {
  return criarRegistroDeFerramentas([ferramenta], [definicao]);
}

class OrquestradorControlado implements OrquestradorConversacional {
  readonly entradas: EntradaOrquestradorConversacional[] = [];

  async decidir(entrada: EntradaOrquestradorConversacional) {
    this.entradas.push(entrada);
    if (entrada.resultados.length === 0) {
      return {
        tipo: 'chamar_ferramenta' as const,
        chamada: {
          id: 'chamada-1',
          nome: 'teste_executar',
          argumentos: { valor: 'aceito' },
        },
      };
    }
    return { tipo: 'responder' as const, resposta: entrada.resultados[0].resposta };
  }
}

describe('orquestração conversacional falsa', () => {
  it('executa chamada, devolve resultado ao orquestrador e preserva a resposta', async () => {
    const orquestrador = new OrquestradorControlado();
    const resultado = await executarTurnoConversacional(
      criarContextoGlobal({ textoOriginal: 'teste' }),
      orquestrador,
      criarRegistro()
    );

    expect(resultado.resposta).toBe(resposta);
    expect(resultado.eventos.map(({ tipo }) => tipo)).toEqual([
      'ferramenta_solicitada',
      'ferramenta_concluida',
      'resposta_concluida',
    ]);
    expect(orquestrador.entradas).toHaveLength(2);
    expect(orquestrador.entradas[1].resultados[0]).toMatchObject({
      chamadaId: 'chamada-1',
      nome: 'teste_executar',
      sucesso: true,
      resposta,
    });
  });

  it('valida os argumentos antes de alcançar a ferramenta existente', () => {
    const registro = criarRegistro();
    expect(() =>
      adaptarChamadaOrquestrada(
        { id: '1', nome: 'teste_executar', argumentos: {} },
        registro,
        'execucao-1'
      )
    ).toThrow('Argumento obrigatório ausente: valor.');
    expect(() =>
      adaptarChamadaOrquestrada(
        { id: '1', nome: 'teste_executar', argumentos: { valor: 'ok', extra: true } },
        registro,
        'execucao-1'
      )
    ).toThrow('Argumento não permitido: extra.');
  });

  it('adapta a chamada sem modificar o contrato da ferramenta', () => {
    expect(
      adaptarChamadaOrquestrada(
        { id: 'chamada-1', nome: 'teste_executar', argumentos: { valor: 'ok' } },
        criarRegistro(),
        'execucao-1'
      )
    ).toEqual({
      idExecucao: 'execucao-1',
      idChamada: 'chamada-1',
      ferramenta: 'teste',
      acao: 'executar',
      argumentos: { valor: 'ok' },
    });
  });

  it('rejeita uma segunda chamada no mesmo turno nesta etapa', async () => {
    const orquestrador: OrquestradorConversacional = {
      decidir: vi.fn(async () => ({
        tipo: 'chamar_ferramenta' as const,
        chamada: { id: 'chamada', nome: 'teste_executar', argumentos: { valor: 'ok' } },
      })),
    };
    await expect(
      executarTurnoConversacional(
        criarContextoGlobal({ textoOriginal: 'teste' }),
        orquestrador,
        criarRegistro()
      )
    ).rejects.toThrow('no máximo uma chamada');
  });

  it('interrompe antes da decisão quando o turno já foi cancelado', async () => {
    const controlador = new AbortController();
    controlador.abort();
    const decidir = vi.fn();
    await expect(
      executarTurnoConversacional(
        criarContextoGlobal({ textoOriginal: 'teste', sinal: controlador.signal }),
        { decidir },
        criarRegistro()
      )
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(decidir).not.toHaveBeenCalled();
  });
});
