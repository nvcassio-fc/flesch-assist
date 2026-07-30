import {
  Ferramenta,
  IdFerramenta,
} from '../../types/ferramentas/ferramenta';

type FerramentaRegistrada = Ferramenta<
  Readonly<Record<string, unknown>>
>;

export interface RegistroDeFerramentas {
  obter(id: IdFerramenta): FerramentaRegistrada | undefined;
  listar(): readonly FerramentaRegistrada[];
}

export function criarRegistroDeFerramentas(
  ferramentas: readonly FerramentaRegistrada[]
): RegistroDeFerramentas {
  const porId = new Map<IdFerramenta, FerramentaRegistrada>();

  ferramentas.forEach((ferramenta) => {
    const { id } = ferramenta.metadados;

    if (porId.has(id)) {
      throw new Error(`Ferramenta duplicada no registro: ${id}.`);
    }

    porId.set(id, ferramenta);
  });

  const lista = Object.freeze([...porId.values()]);

  return Object.freeze({
    obter(id: IdFerramenta) {
      return porId.get(id);
    },
    listar() {
      return lista;
    },
  });
}
