import type {
  EventoTurnoConversacional,
  ResultadoTurnoConversacional,
} from '../../types/conversa/evento-turno-conversacional';
import type { OrquestradorConversacional } from '../../types/conversa/orquestrador-conversacional';
import type { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import { adaptarChamadaOrquestrada } from '../ferramentas/adaptar-chamada-orquestrada';
import { executarChamadaFerramenta } from '../ferramentas/executor-de-plano';
import type { RegistroDeFerramentas } from '../ferramentas/registro-de-ferramentas';

function verificarCancelamento(contexto: ContextoGlobal) {
  if (contexto.sinal?.aborted) {
    throw contexto.sinal.reason ?? new DOMException('Operação cancelada.', 'AbortError');
  }
}

export async function executarTurnoConversacional(
  contexto: ContextoGlobal,
  orquestrador: OrquestradorConversacional,
  registro: RegistroDeFerramentas
): Promise<ResultadoTurnoConversacional> {
  verificarCancelamento(contexto);
  const ferramentas = registro.listarDefinicoes({ somenteDisponiveis: true });
  const eventos: EventoTurnoConversacional[] = [];
  const primeiraDecisao = await orquestrador.decidir({
    contexto,
    ferramentas,
    resultados: Object.freeze([]),
  });
  verificarCancelamento(contexto);

  if (primeiraDecisao.tipo === 'responder') {
    eventos.push(Object.freeze({
      tipo: 'resposta_concluida',
      resposta: primeiraDecisao.resposta,
    }));
    return Object.freeze({
      resposta: primeiraDecisao.resposta,
      eventos: Object.freeze(eventos),
    });
  }

  eventos.push(Object.freeze({
    tipo: 'ferramenta_solicitada',
    chamada: primeiraDecisao.chamada,
  }));
  const chamada = adaptarChamadaOrquestrada(
    primeiraDecisao.chamada,
    registro,
    contexto.execucaoId
  );
  const respostaFerramenta = await executarChamadaFerramenta(
    chamada,
    contexto,
    registro
  );
  verificarCancelamento(contexto);
  const resultadoFerramenta = Object.freeze({
    chamadaId: primeiraDecisao.chamada.id,
    nome: primeiraDecisao.chamada.nome,
    sucesso: !respostaFerramenta.erro,
    resposta: respostaFerramenta,
  });
  eventos.push(Object.freeze({
    tipo: 'ferramenta_concluida',
    resultado: resultadoFerramenta,
  }));

  const decisaoFinal = await orquestrador.decidir({
    contexto,
    ferramentas,
    resultados: Object.freeze([resultadoFerramenta]),
  });
  verificarCancelamento(contexto);
  if (decisaoFinal.tipo !== 'responder') {
    throw new Error('A Etapa B aceita no máximo uma chamada de ferramenta por turno.');
  }
  eventos.push(Object.freeze({
    tipo: 'resposta_concluida',
    resposta: decisaoFinal.resposta,
  }));
  return Object.freeze({
    resposta: decisaoFinal.resposta,
    eventos: Object.freeze(eventos),
  });
}
