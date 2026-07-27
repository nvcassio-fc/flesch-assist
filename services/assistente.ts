import {
  cancelarEventoPorHorario,
  criarEventoNatural,
  listarEventosHoje,
} from './agenda';

export async function processarComando(comando: string) {
  const texto = comando.toLowerCase();

  if (
    texto.includes('cancelar') ||
    texto.includes('desmarcar') ||
    texto.includes('excluir') ||
    texto.includes('apagar')
  ) {
    return await cancelarEventoPorHorario(comando);
  }

  if (texto.includes('agendar')) {
    return await criarEventoNatural(comando);
  }

  if (
    texto.includes('hoje') ||
    texto.includes('agenda') ||
    texto.includes('compromissos')
  ) {
    return await listarEventosHoje();
  }

  if (texto.includes('pesquisar')) {
    return 'Iniciando pesquisa técnica automotiva...';
  }

  return 'Desculpe, ainda não entendi esse comando.';
}