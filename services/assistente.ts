import type { ResultadoTurnoConversacional } from '../types/conversa/evento-turno-conversacional';
import {
  criarContextoGlobal,
  type OrigemComando,
} from '../types/ferramentas/contexto-global';
import { criarRespostaConversa } from '../types/resposta-assistente';
import { executarSistemaDeFerramentasDetalhado } from './ferramentas/composicao';

export const MENSAGEM_ERRO_PROCESSAMENTO =
  'Não consegui processar esse comando agora. Tente novamente.';

type OpcoesProcessarComando = {
  origem?: OrigemComando;
  sessaoId?: string;
  sinal?: AbortSignal;
};

export async function processarComando(
  comando: string,
  opcoes: OpcoesProcessarComando = {}
) {
  return (await processarTurnoConversacional(comando, opcoes)).resposta;
}

export async function processarTurnoConversacional(
  comando: string,
  opcoes: OpcoesProcessarComando = {}
): Promise<ResultadoTurnoConversacional> {
  try {
    const contexto = criarContextoGlobal({
      textoOriginal: comando,
      origem: opcoes.origem,
      sessaoId: opcoes.sessaoId,
      sinal: opcoes.sinal,
    });
    return await executarSistemaDeFerramentasDetalhado(contexto);
  } catch (error) {
    console.log('Erro ao processar comando:', error);
    const resposta = criarRespostaConversa({
      texto: MENSAGEM_ERRO_PROCESSAMENTO,
      textoFalado: 'Não consegui processar esse comando agora.',
      erro: true,
    });
    return Object.freeze({
      resposta,
      eventos: Object.freeze([
        Object.freeze({ tipo: 'resposta_concluida' as const, resposta }),
      ]),
    });
  }
}
