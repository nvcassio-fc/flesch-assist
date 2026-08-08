import type {
  EntradaOrquestradorConversacional,
  OrquestradorConversacional,
} from '../../types/conversa/orquestrador-conversacional';
import { rotearIntencao } from '../ferramentas/roteador-de-intencoes';
import { DEFINICOES_FERRAMENTAS_ATUAIS } from '../ferramentas/definicoes-ferramentas';

export class OrquestradorConversacionalFalso
  implements OrquestradorConversacional
{
  async decidir(entrada: EntradaOrquestradorConversacional) {
    const ultimoResultado = entrada.resultados.at(-1);
    if (ultimoResultado) {
      return Object.freeze({
        tipo: 'responder' as const,
        resposta: ultimoResultado.resposta,
      });
    }

    const decisao = rotearIntencao(entrada.contexto);
    const definicao = [...entrada.ferramentas, ...DEFINICOES_FERRAMENTAS_ATUAIS].find(
      ({ ferramenta, acao }) =>
        ferramenta === decisao.ferramenta && acao === decisao.acao
    );
    if (!definicao) {
      throw new Error(
        `Não existe definição para ${decisao.ferramenta}:${decisao.acao}.`
      );
    }

    return Object.freeze({
      tipo: 'chamar_ferramenta' as const,
      chamada: Object.freeze({
        id: `chamada-${entrada.contexto.execucaoId}-1`,
        nome: definicao.nome,
        argumentos: Object.freeze({ ...decisao.argumentos }),
      }),
    });
  }
}
