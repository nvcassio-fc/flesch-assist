import type { PortaDiagnostico } from '../../types/diagnostico/porta-diagnostico';
import type { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import { PortaDiagnosticoIndisponivel } from '../diagnostico/porta-diagnostico-indisponivel';
import { ferramentaAgenda } from './ferramenta-agenda';
import { ferramentaConversa } from './ferramenta-conversa';
import { criarFerramentaDiagnostico } from './ferramenta-diagnostico';
import { executarPlano } from './executor-de-plano';
import { criarPlanoDeExecucao } from './planejador-de-execucao';
import { criarRegistroDeFerramentas } from './registro-de-ferramentas';
import { rotearIntencao } from './roteador-de-intencoes';

export type OpcoesSistemaFerramentas = Readonly<{
  portaDiagnostico?: PortaDiagnostico;
}>;

export function criarSistemaDeFerramentas(
  opcoes: OpcoesSistemaFerramentas = {},
) {
  const portaDiagnostico =
    opcoes.portaDiagnostico ?? new PortaDiagnosticoIndisponivel();
  const registro = criarRegistroDeFerramentas([
    ferramentaAgenda,
    criarFerramentaDiagnostico(portaDiagnostico),
    ferramentaConversa,
  ]);
  return Object.freeze({
    registro,
    async executar(contexto: ContextoGlobal) {
      const decisao = rotearIntencao(contexto);
      const plano = criarPlanoDeExecucao(decisao, contexto);
      return executarPlano(plano, contexto, registro);
    },
  });
}

const sistemaPadrao = criarSistemaDeFerramentas();
export const registroDeFerramentas = sistemaPadrao.registro;

export function executarSistemaDeFerramentas(contexto: ContextoGlobal) {
  return sistemaPadrao.executar(contexto);
}
