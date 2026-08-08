import type { OrquestradorConversacional, ResultadoOrquestracaoConversacional } from '../../src/dominio/conversa/orquestrador-conversacional';

export class OrquestradorConversacionalFalso implements OrquestradorConversacional {
  readonly disponivel = true;
  readonly entradas: Parameters<OrquestradorConversacional['responder']>[0][] = [];

  constructor(private readonly executar: (entrada: Parameters<OrquestradorConversacional['responder']>[0]) => Promise<ResultadoOrquestracaoConversacional> = async () => ({ texto: 'Resposta falsa segura.' })) {}

  async responder(entrada: Parameters<OrquestradorConversacional['responder']>[0]) {
    this.entradas.push(entrada);
    return this.executar(entrada);
  }
}
