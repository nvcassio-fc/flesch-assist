import { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import { PlanoDeExecucao } from '../../types/ferramentas/plano-de-execucao';
import { DecisaoRoteamento } from '../../types/ferramentas/roteamento';

export function criarPlanoDeExecucao(
  decisao: DecisaoRoteamento,
  contexto: ContextoGlobal
): PlanoDeExecucao {
  return Object.freeze({
    id: `plano-${contexto.execucaoId}`,
    objetivo: `${decisao.ferramenta}:${decisao.acao}`,
    estrategia: 'sequencial',
    etapas: Object.freeze([
      Object.freeze({
        id: `etapa-${contexto.execucaoId}-1`,
        ferramenta: decisao.ferramenta,
        acao: decisao.acao,
        argumentos: Object.freeze({ ...decisao.argumentos }),
        dependeDe: Object.freeze([]),
        requerConfirmacao: false,
      }),
    ]),
  });
}
