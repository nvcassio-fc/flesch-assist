import { Ferramenta } from '../../types/ferramentas/ferramenta';
import { criarRespostaConversa } from '../../types/resposta-assistente';

type ArgumentosConversa = Readonly<Record<string, unknown>>;

export const ferramentaConversa: Ferramenta<ArgumentosConversa> = {
  metadados: Object.freeze({
    id: 'conversa',
    nome: 'Conversa',
    descricao: 'Fornece respostas locais e o fallback do assistente.',
    categoria: 'conversa',
    prioridade: 0,
    confirmacao: 'nunca',
    funcionaOffline: true,
    dependeDeBackend: false,
    usaIA: false,
  }),

  async executar(chamada) {
    switch (chamada.acao) {
      case 'entrada_vazia':
        return criarRespostaConversa({
          texto: 'Digite um comando para eu executar.',
          textoFalado: 'Diga ou digite um comando.',
        });
      case 'pesquisa_provisoria':
        return criarRespostaConversa({
          texto: 'Iniciando pesquisa técnica automotiva...',
          textoFalado: 'Iniciando pesquisa técnica automotiva.',
        });
      case 'comando_desconhecido':
        return criarRespostaConversa({
          texto: 'Desculpe, ainda não entendi esse comando.',
          textoFalado: 'Desculpe, ainda não entendi esse comando.',
        });
      default:
        throw new Error(
          `Ação de conversa não suportada: ${chamada.acao}.`
        );
    }
  },
};
