import type { ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses';

import type { OrquestradorConversacional } from '../../../dominio/conversa/orquestrador-conversacional';
import { ClienteRespostasOpenAIOficial, type ClienteRespostasOpenAI } from '../../diagnostico/openai/cliente-respostas-openai';
import type { EsforcoRaciocinioDiagnosticoOpenAI } from '../../diagnostico/openai/configuracao-provedor-openai';
import { criarSafetyIdentifier } from '../../diagnostico/openai/safety-identifier';

export const INSTRUCOES_CONVERSA_V1 = `Voce e um assistente de oficina automotiva. Responda diretamente, em portugues claro, com prudencia e sem inventar fatos. Nesta etapa voce nao possui ferramentas: nao afirme ter agendado, pesquisado ou executado diagnosticos. Quando uma acao externa for necessaria, explique essa limitacao.`;

export class OrquestradorConversacionalOpenAI implements OrquestradorConversacional {
  readonly disponivel = true;

  constructor(
    private readonly configuracao: Readonly<{
      modelo: string;
      maxOutputTokens: number;
      esforcoRaciocinio: EsforcoRaciocinioDiagnosticoOpenAI;
      segredoSafetyIdentifier: string;
    }>,
    private readonly cliente: ClienteRespostasOpenAI,
  ) {}

  async responder(entrada: Parameters<OrquestradorConversacional['responder']>[0]) {
    const parametros: ResponseCreateParamsNonStreaming = {
      model: this.configuracao.modelo,
      instructions: INSTRUCOES_CONVERSA_V1,
      input: entrada.mensagens.map((mensagem) => ({
        role: mensagem.papel === 'usuario' ? 'user' : 'assistant',
        content: mensagem.texto,
      })),
      max_output_tokens: this.configuracao.maxOutputTokens,
      reasoning: { effort: this.configuracao.esforcoRaciocinio },
      safety_identifier: criarSafetyIdentifier(entrada.clienteId, this.configuracao.segredoSafetyIdentifier),
      store: false,
      stream: false,
    };
    const resposta = await this.cliente.criar(parametros, entrada.sinal);
    if (resposta.status !== 'completed' || !resposta.output_text.trim()) {
      throw new Error('Resposta conversacional invalida.');
    }
    return {
      texto: resposta.output_text,
      ...(resposta.usage ? {
        tokensEntrada: resposta.usage.input_tokens,
        tokensSaida: resposta.usage.output_tokens,
        tokensTotal: resposta.usage.total_tokens,
      } : {}),
    };
  }
}

export function criarOrquestradorConversacionalOpenAI(opcoes: Readonly<{
  apiKey: string;
  modelo: string;
  maxOutputTokens: number;
  esforcoRaciocinio: EsforcoRaciocinioDiagnosticoOpenAI;
  segredoSafetyIdentifier: string;
}>, cliente: ClienteRespostasOpenAI = new ClienteRespostasOpenAIOficial(opcoes.apiKey)) {
  return new OrquestradorConversacionalOpenAI(opcoes, cliente);
}
