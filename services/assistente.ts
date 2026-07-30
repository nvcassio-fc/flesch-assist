import {
  cancelarEventoPorHorarioEstruturado,
  confirmarCancelamentoEstruturado,
  criarEventoNaturalEstruturado,
  desistirDoCancelamentoEstruturado,
  listarEventosHojeEstruturado,
  selecionarEventoParaCancelamentoEstruturado,
} from './agenda';
import { adaptarRespostaDaAgenda } from './adaptadores/adaptador-agenda';
import { criarRespostaConversa } from '../types/resposta-assistente';

export const MENSAGEM_ERRO_PROCESSAMENTO =
  'Não consegui processar esse comando agora. Tente novamente.';

export async function processarComando(comando: string) {
  try {
    const texto = comando.trim().toLowerCase();

    if (!texto) {
      return criarRespostaConversa({
        texto: 'Digite um comando para eu executar.',
        textoFalado: 'Diga ou digite um comando.',
      });
    }

    if (/\b(opção|opcao)\s*\d+\b/i.test(texto)) {
      return adaptarRespostaDaAgenda(
        selecionarEventoParaCancelamentoEstruturado(texto)
      );
    }

    if (
      texto === 'sim' ||
      texto === 'confirmar' ||
      texto === 'confirmo' ||
      texto === 'sim, confirmar' ||
      texto === 'sim confirmar' ||
      texto === 'pode cancelar'
    ) {
      return adaptarRespostaDaAgenda(
        await confirmarCancelamentoEstruturado()
      );
    }

    if (
      texto === 'não' ||
      texto === 'nao' ||
      texto === 'desistir' ||
      texto === 'não cancelar' ||
      texto === 'nao cancelar'
    ) {
      return adaptarRespostaDaAgenda(
        desistirDoCancelamentoEstruturado()
      );
    }

    if (
      texto.includes('cancelar') ||
      texto.includes('desmarcar') ||
      texto.includes('excluir') ||
      texto.includes('apagar')
    ) {
      return adaptarRespostaDaAgenda(
        await cancelarEventoPorHorarioEstruturado(comando)
      );
    }

    if (texto.includes('agendar')) {
      return adaptarRespostaDaAgenda(
        await criarEventoNaturalEstruturado(comando)
      );
    }

    if (
      texto.includes('hoje') ||
      texto.includes('agenda') ||
      texto.includes('compromissos')
    ) {
      return adaptarRespostaDaAgenda(
        await listarEventosHojeEstruturado()
      );
    }

    if (texto.includes('pesquisar')) {
      return criarRespostaConversa({
        texto: 'Iniciando pesquisa técnica automotiva...',
        textoFalado: 'Iniciando pesquisa técnica automotiva.',
      });
    }

    return criarRespostaConversa({
      texto: 'Desculpe, ainda não entendi esse comando.',
      textoFalado: 'Desculpe, ainda não entendi esse comando.',
    });
  } catch (error) {
    console.log('Erro ao processar comando:', error);
    return criarRespostaConversa({
      texto: MENSAGEM_ERRO_PROCESSAMENTO,
      textoFalado: 'Não consegui processar esse comando agora.',
      erro: true,
    });
  }
}
