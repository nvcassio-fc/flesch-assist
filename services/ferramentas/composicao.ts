import { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import { ferramentaAgenda } from './ferramenta-agenda';
import { ferramentaConversa } from './ferramenta-conversa';
import { executarPlano } from './executor-de-plano';
import { criarPlanoDeExecucao } from './planejador-de-execucao';
import { criarRegistroDeFerramentas } from './registro-de-ferramentas';
import { rotearIntencao } from './roteador-de-intencoes';

export const registroDeFerramentas = criarRegistroDeFerramentas([
  ferramentaAgenda,
  ferramentaConversa,
]);

export async function executarSistemaDeFerramentas(
  contexto: ContextoGlobal
) {
  const decisao = rotearIntencao(contexto);
  const plano = criarPlanoDeExecucao(decisao, contexto);

  return executarPlano(plano, contexto, registroDeFerramentas);
}
