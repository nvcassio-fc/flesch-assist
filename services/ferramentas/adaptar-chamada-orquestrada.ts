import type { ChamadaFerramentaOrquestrada } from '../../types/conversa/orquestrador-conversacional';
import type { ChamadaFerramenta } from '../../types/ferramentas/ferramenta';
import type { RegistroDeFerramentas } from './registro-de-ferramentas';
import { validarArgumentosFerramenta } from './validar-argumentos-ferramenta';

export function adaptarChamadaOrquestrada(
  chamada: ChamadaFerramentaOrquestrada,
  registro: RegistroDeFerramentas,
  idExecucao: string
): ChamadaFerramenta<Readonly<Record<string, unknown>>> {
  const definicao = registro.obterDefinicao(chamada.nome);
  if (!definicao) {
    throw new Error(`Definição de ferramenta não registrada: ${chamada.nome}.`);
  }

  validarArgumentosFerramenta(chamada.argumentos, definicao.argumentos);
  return Object.freeze({
    idExecucao,
    idChamada: chamada.id,
    ferramenta: definicao.ferramenta,
    acao: definicao.acao,
    argumentos: Object.freeze({ ...chamada.argumentos }),
  });
}
