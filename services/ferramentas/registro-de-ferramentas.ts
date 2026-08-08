import {
  Ferramenta,
  IdFerramenta,
} from '../../types/ferramentas/ferramenta';
import type { DefinicaoFerramentaOrquestrador } from '../../types/ferramentas/definicao-ferramenta-orquestrador';

type FerramentaRegistrada = Ferramenta<
  Readonly<Record<string, unknown>>
>;

export interface RegistroDeFerramentas {
  obter(id: IdFerramenta): FerramentaRegistrada | undefined;
  listar(): readonly FerramentaRegistrada[];
  obterDefinicao(nome: string): DefinicaoFerramentaOrquestrador | undefined;
  listarDefinicoes(opcoes?: Readonly<{ somenteDisponiveis?: boolean }>): readonly DefinicaoFerramentaOrquestrador[];
}

export function criarRegistroDeFerramentas(
  ferramentas: readonly FerramentaRegistrada[],
  definicoes: readonly DefinicaoFerramentaOrquestrador[] = []
): RegistroDeFerramentas {
  const porId = new Map<IdFerramenta, FerramentaRegistrada>();
  const definicoesPorNome = new Map<string, DefinicaoFerramentaOrquestrador>();

  ferramentas.forEach((ferramenta) => {
    const { id } = ferramenta.metadados;

    if (porId.has(id)) {
      throw new Error(`Ferramenta duplicada no registro: ${id}.`);
    }

    porId.set(id, ferramenta);
  });

  const lista = Object.freeze([...porId.values()]);
  definicoes.forEach((definicao) => {
    if (!porId.has(definicao.ferramenta)) {
      throw new Error(`Definição referencia ferramenta não registrada: ${definicao.ferramenta}.`);
    }
    if (definicoesPorNome.has(definicao.nome)) {
      throw new Error(`Definição de ferramenta duplicada: ${definicao.nome}.`);
    }
    definicoesPorNome.set(definicao.nome, Object.freeze(definicao));
  });
  const listaDefinicoes = Object.freeze([...definicoesPorNome.values()]);
  const listaDisponiveis = Object.freeze(
    listaDefinicoes.filter(({ disponivelAoOrquestrador }) => disponivelAoOrquestrador)
  );

  return Object.freeze({
    obter(id: IdFerramenta) {
      return porId.get(id);
    },
    listar() {
      return lista;
    },
    obterDefinicao(nome: string) {
      return definicoesPorNome.get(nome);
    },
    listarDefinicoes(
      opcoes: Readonly<{ somenteDisponiveis?: boolean }> = {}
    ) {
      return opcoes.somenteDisponiveis ? listaDisponiveis : listaDefinicoes;
    },
  });
}
