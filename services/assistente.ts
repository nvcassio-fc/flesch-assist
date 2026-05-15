export function processarComando(comando: string) {
  const texto = comando.toLowerCase();

  if (texto.includes('hoje')) {
    return 'Hoje você tem diagnóstico do Gol às 9h e entrega da Captiva às 17h.';
  }

  if (texto.includes('agendar')) {
    return 'Compromisso agendado com sucesso.';
  }

  if (texto.includes('pesquisar')) {
    return 'Iniciando pesquisa técnica automotiva...';
  }

  return 'Desculpe, ainda não entendi esse comando.';
}