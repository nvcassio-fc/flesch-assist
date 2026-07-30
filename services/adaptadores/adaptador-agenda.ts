import { RespostaAgenda } from '../../types/resposta-assistente';
import { ResultadoAgenda } from '../../types/resultado-agenda';

function criarTextoFalado(resultado: ResultadoAgenda) {
  if (
    resultado.operacao === 'listar' &&
    resultado.estado === 'sucesso' &&
    resultado.eventos.length > 1
  ) {
    return `Você tem ${resultado.eventos.length} compromissos hoje. Eu mostrei os detalhes na tela.`;
  }

  if (
    resultado.operacao === 'preparar_cancelamento' &&
    resultado.estado === 'nao_encontrado' &&
    resultado.eventos.length > 0
  ) {
    return 'Não encontrei compromisso nesse horário. Mostrei os demais compromissos do dia na tela.';
  }

  return resultado.texto;
}

export function adaptarRespostaDaAgenda(
  resultado: ResultadoAgenda
): RespostaAgenda {
  return {
    tipo: 'agenda',
    operacao: resultado.operacao,
    estado: resultado.estado,
    titulo: resultado.titulo,
    eventos: resultado.eventos,
    texto: resultado.texto,
    textoFalado: criarTextoFalado(resultado),
    erro: resultado.estado === 'erro',
  };
}
