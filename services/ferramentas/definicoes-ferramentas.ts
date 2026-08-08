import type { DefinicaoFerramentaOrquestrador } from '../../types/ferramentas/definicao-ferramenta-orquestrador';

const semArgumentos = Object.freeze({
  tipo: 'object' as const,
  propriedades: Object.freeze({}),
  obrigatorios: Object.freeze([]),
  permitePropriedadesAdicionais: false,
});

const comandoObrigatorio = Object.freeze({
  tipo: 'object' as const,
  propriedades: Object.freeze({
    comando: Object.freeze({
      tipo: 'string' as const,
      descricao: 'Comando original do usuário necessário para interpretar a ação.',
    }),
  }),
  obrigatorios: Object.freeze(['comando']),
  permitePropriedadesAdicionais: false,
});

function definir(
  definicao: DefinicaoFerramentaOrquestrador
): DefinicaoFerramentaOrquestrador {
  return Object.freeze(definicao);
}

export const DEFINICOES_FERRAMENTAS_ATUAIS = Object.freeze([
  definir({
    nome: 'agenda_listar',
    descricao: 'Lista os compromissos de hoje no calendário local.',
    ferramenta: 'agenda',
    acao: 'listar',
    argumentos: semArgumentos,
    localExecucao: 'aplicativo',
    efeito: 'leitura',
    confirmacao: 'nunca',
    disponivelAoOrquestrador: true,
  }),
  definir({
    nome: 'agenda_criar',
    descricao: 'Cria um compromisso no calendário local a partir do comando do usuário.',
    ferramenta: 'agenda',
    acao: 'criar',
    argumentos: comandoObrigatorio,
    localExecucao: 'aplicativo',
    efeito: 'efeito_colateral',
    confirmacao: 'conforme_acao',
    disponivelAoOrquestrador: true,
  }),
  definir({
    nome: 'agenda_preparar_cancelamento',
    descricao: 'Localiza compromissos e prepara um cancelamento que ainda deverá ser confirmado.',
    ferramenta: 'agenda',
    acao: 'preparar_cancelamento',
    argumentos: comandoObrigatorio,
    localExecucao: 'aplicativo',
    efeito: 'leitura',
    confirmacao: 'conforme_acao',
    disponivelAoOrquestrador: true,
  }),
  definir({
    nome: 'agenda_selecionar_cancelamento',
    descricao: 'Seleciona um dos compromissos previamente apresentados para cancelamento.',
    ferramenta: 'agenda',
    acao: 'selecionar_cancelamento',
    argumentos: comandoObrigatorio,
    localExecucao: 'aplicativo',
    efeito: 'leitura',
    confirmacao: 'conforme_acao',
    disponivelAoOrquestrador: true,
  }),
  definir({
    nome: 'agenda_confirmar_cancelamento',
    descricao: 'Confirma e efetiva o cancelamento de um compromisso previamente preparado.',
    ferramenta: 'agenda',
    acao: 'confirmar_cancelamento',
    argumentos: semArgumentos,
    localExecucao: 'aplicativo',
    efeito: 'efeito_colateral',
    confirmacao: 'sempre',
    disponivelAoOrquestrador: true,
  }),
  definir({
    nome: 'agenda_desistir_cancelamento',
    descricao: 'Descarta o cancelamento que estava aguardando confirmação.',
    ferramenta: 'agenda',
    acao: 'desistir_cancelamento',
    argumentos: semArgumentos,
    localExecucao: 'aplicativo',
    efeito: 'leitura',
    confirmacao: 'nunca',
    disponivelAoOrquestrador: true,
  }),
  definir({
    nome: 'diagnostico_analisar',
    descricao: 'Executa a triagem automotiva existente usando o contrato de diagnóstico V1.',
    ferramenta: 'diagnostico',
    acao: 'analisar',
    argumentos: semArgumentos,
    localExecucao: 'backend',
    efeito: 'leitura',
    confirmacao: 'nunca',
    disponivelAoOrquestrador: true,
  }),
  definir({
    nome: 'conversa_entrada_vazia',
    descricao: 'Resposta local para uma entrada vazia.',
    ferramenta: 'conversa',
    acao: 'entrada_vazia',
    argumentos: semArgumentos,
    localExecucao: 'aplicativo',
    efeito: 'leitura',
    confirmacao: 'nunca',
    disponivelAoOrquestrador: false,
  }),
  definir({
    nome: 'conversa_pesquisa_provisoria',
    descricao: 'Resposta provisória local enquanto Pesquisa ainda não é uma ferramenta.',
    ferramenta: 'conversa',
    acao: 'pesquisa_provisoria',
    argumentos: semArgumentos,
    localExecucao: 'aplicativo',
    efeito: 'leitura',
    confirmacao: 'nunca',
    disponivelAoOrquestrador: false,
  }),
  definir({
    nome: 'conversa_comando_desconhecido',
    descricao: 'Fallback local para comandos não reconhecidos.',
    ferramenta: 'conversa',
    acao: 'comando_desconhecido',
    argumentos: semArgumentos,
    localExecucao: 'aplicativo',
    efeito: 'leitura',
    confirmacao: 'nunca',
    disponivelAoOrquestrador: false,
  }),
] satisfies readonly DefinicaoFerramentaOrquestrador[]);
