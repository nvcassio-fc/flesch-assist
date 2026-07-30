import { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import {
  PlanoDeExecucao,
  ResultadoDoPlano,
} from '../../types/ferramentas/plano-de-execucao';
import { RegistroDeFerramentas } from './registro-de-ferramentas';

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
  const ferramenta = registro.obter(etapa.ferramenta);

  if (!ferramenta) {
    throw new Error(
      `Ferramenta não registrada: ${etapa.ferramenta}.`
    );
  }

  return ferramenta.executar(
    {
      idExecucao: contexto.execucaoId,
      ferramenta: etapa.ferramenta,
      acao: etapa.acao,
      argumentos: etapa.argumentos,
    },
    contexto
  );
}
