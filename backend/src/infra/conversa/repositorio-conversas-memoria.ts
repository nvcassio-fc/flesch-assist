import type {
  ConversaArmazenada,
  RepositorioConversas,
} from '../../dominio/conversa/repositorio-conversas';

export class RepositorioConversasMemoria implements RepositorioConversas {
  private readonly conversas = new Map<string, ConversaArmazenada>();

  constructor(private readonly maxMensagensArmazenadas = 100) {
    if (!Number.isInteger(maxMensagensArmazenadas) || maxMensagensArmazenadas < 2) {
      throw new Error('maxMensagensArmazenadas deve ser inteiro maior ou igual a 2.');
    }
  }

  obter(chave: string): ConversaArmazenada {
    const conversa = this.conversas.get(chave);
    return conversa
      ? { revisao: conversa.revisao, mensagens: [...conversa.mensagens] }
      : { revisao: 0, mensagens: [] };
  }

  salvarTurno(chave: string, revisaoEsperada: number, usuario: ConversaArmazenada['mensagens'][number], assistente: ConversaArmazenada['mensagens'][number]) {
    const atual = this.conversas.get(chave) ?? { revisao: 0, mensagens: [] };
    if (atual.revisao !== revisaoEsperada) return false;
    this.conversas.set(chave, {
      revisao: atual.revisao + 1,
      mensagens: [...atual.mensagens, usuario, assistente].slice(-this.maxMensagensArmazenadas),
    });
    return true;
  }
}
