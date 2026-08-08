import type { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import type { ChamadaFerramenta } from '../../types/ferramentas/ferramenta';
import type {
  PlanoDeExecucao,
  ResultadoDoPlano,
} from '../../types/ferramentas/plano-de-execucao';
import type { RegistroDeFerramentas } from './registro-de-ferramentas';

export async function executarChamadaFerramenta(
  chamada: ChamadaFerramenta<Readonly<Record<string, unknown>>>,
  contexto: ContextoGlobal,
  registro: RegistroDeFerramentas
): Promise<ResultadoDoPlano> {
  const ferramenta = registro.obter(chamada.ferramenta);
  if (!ferramenta) {
    throw new Error(`Ferramenta não registrada: ${chamada.ferramenta}.`);
  }
  return ferramenta.executar(chamada, contexto);
}

export async function executarPlano(
  plano: PlanoDeExecucao,
  contexto: ContextoGlobal,
  registro: RegistroDeFerramentas
): Promise<ResultadoDoPlano> {
  if (plano.etapas.length !== 1) {
    throw new Error(
      `A Etapa 3.0 aceita exatamente uma etapa; recebidas: ${plano.etapas.length}.`
    );
  }

  const etapa = plano.etapas[0];
  return executarChamadaFerramenta(
    Object.freeze({
      idExecucao: contexto.execucaoId,
      ferramenta: etapa.ferramenta,
      acao: etapa.acao,
      argumentos: etapa.argumentos,
    }),
    contexto,
    registro
  );
}
