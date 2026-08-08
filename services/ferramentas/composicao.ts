import type { PortaDiagnostico } from '../../types/diagnostico/porta-diagnostico';
import type { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import type { OrquestradorConversacional } from '../../types/conversa/orquestrador-conversacional';
import { PortaDiagnosticoIndisponivel } from '../diagnostico/porta-diagnostico-indisponivel';
import { executarTurnoConversacional } from '../conversa/executar-turno-conversacional';
import { OrquestradorConversacionalFalso } from '../conversa/orquestrador-conversacional-falso';
import { DEFINICOES_FERRAMENTAS_ATUAIS } from './definicoes-ferramentas';
import { ferramentaAgenda } from './ferramenta-agenda';
import { ferramentaConversa } from './ferramenta-conversa';
import { criarFerramentaDiagnostico } from './ferramenta-diagnostico';
import { criarRegistroDeFerramentas } from './registro-de-ferramentas';

export type OpcoesSistemaFerramentas = Readonly<{
  portaDiagnostico?: PortaDiagnostico;
  orquestrador?: OrquestradorConversacional;
}>;

export function criarSistemaDeFerramentas(
  opcoes: OpcoesSistemaFerramentas = {},
) {
  const portaDiagnostico =
    opcoes.portaDiagnostico ?? new PortaDiagnosticoIndisponivel();
  const orquestrador = opcoes.orquestrador ?? new OrquestradorConversacionalFalso();
  const registro = criarRegistroDeFerramentas(
    [ferramentaAgenda, criarFerramentaDiagnostico(portaDiagnostico), ferramentaConversa],
    DEFINICOES_FERRAMENTAS_ATUAIS
  );
  return Object.freeze({
    registro,
    executarDetalhado(contexto: ContextoGlobal) {
      return executarTurnoConversacional(contexto, orquestrador, registro);
    },
    async executar(contexto: ContextoGlobal) {
      return (await executarTurnoConversacional(contexto, orquestrador, registro)).resposta;
    },
  });
}

const sistemaPadrao = criarSistemaDeFerramentas();
export const registroDeFerramentas = sistemaPadrao.registro;

export function executarSistemaDeFerramentas(contexto: ContextoGlobal) {
  return sistemaPadrao.executar(contexto);
}

export function executarSistemaDeFerramentasDetalhado(contexto: ContextoGlobal) {
  return sistemaPadrao.executarDetalhado(contexto);
}
