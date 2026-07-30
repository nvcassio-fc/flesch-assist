import { ContextoGlobal } from '../../types/ferramentas/contexto-global';
import { DecisaoRoteamento } from '../../types/ferramentas/roteamento';

function decisaoAgenda(
  acao: string,
  argumentos: Readonly<Record<string, unknown>> = {}
): DecisaoRoteamento {
  return {
    tipo: 'ferramenta',
    ferramenta: 'agenda',
    acao,
    argumentos,
    origem: 'regra-local',
  };
}

function decisaoConversa(
  acao: string,
  origem: 'regra-local' | 'fallback'
): DecisaoRoteamento {
  return {
    tipo: 'ferramenta',
    ferramenta: 'conversa',
    acao,
    argumentos: {},
    origem,
  };
}

export function rotearIntencao(
  contexto: ContextoGlobal
): DecisaoRoteamento {
  const texto = contexto.textoNormalizado;

  if (!texto) {
    return decisaoConversa('entrada_vazia', 'regra-local');
  }

  if (/\b(opção|opcao)\s*\d+\b/i.test(texto)) {
    return decisaoAgenda('selecionar_cancelamento', {
      comando: texto,
    });
  }

  if (
    texto === 'sim' ||
    texto === 'confirmar' ||
    texto === 'confirmo' ||
    texto === 'sim, confirmar' ||
    texto === 'sim confirmar' ||
    texto === 'pode cancelar'
  ) {
    return decisaoAgenda('confirmar_cancelamento');
  }

  if (
    texto === 'não' ||
    texto === 'nao' ||
    texto === 'desistir' ||
    texto === 'não cancelar' ||
    texto === 'nao cancelar'
  ) {
    return decisaoAgenda('desistir_cancelamento');
  }

  if (
    texto.includes('cancelar') ||
    texto.includes('desmarcar') ||
    texto.includes('excluir') ||
    texto.includes('apagar')
  ) {
    return decisaoAgenda('preparar_cancelamento', {
      comando: contexto.textoOriginal,
    });
  }

  if (texto.includes('agendar')) {
    return decisaoAgenda('criar', {
      comando: contexto.textoOriginal,
    });
  }

  if (
    texto.includes('hoje') ||
    texto.includes('agenda') ||
    texto.includes('compromissos')
  ) {
    return decisaoAgenda('listar');
  }

  if (texto.includes('pesquisar')) {
    return decisaoConversa('pesquisa_provisoria', 'regra-local');
  }

  return decisaoConversa('comando_desconhecido', 'fallback');
}
