import {
  criarContextoGlobal,
  OrigemComando,
} from '../types/ferramentas/contexto-global';
import { criarRespostaConversa } from '../types/resposta-assistente';
import { executarSistemaDeFerramentas } from './ferramentas/composicao';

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
  try {
    const contexto = criarContextoGlobal({
      textoOriginal: comando,
      origem: opcoes.origem,
      sessaoId: opcoes.sessaoId,
      sinal: opcoes.sinal,
    });

    return await executarSistemaDeFerramentas(contexto);
  } catch (error) {
    console.log('Erro ao processar comando:', error);
    return criarRespostaConversa({
      texto: MENSAGEM_ERRO_PROCESSAMENTO,
      textoFalado: 'Não consegui processar esse comando agora.',
      erro: true,
    });
  }
}
