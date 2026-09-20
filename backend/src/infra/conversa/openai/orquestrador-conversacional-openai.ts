import { INSTRUCOES_FERRAMENTAS_OBD_V1 } from '@flesch/contracts/conversa/v1';
import type {
  Response,
  ResponseCreateParamsNonStreaming,
  ResponseFunctionToolCall,
  ResponseInput,
  ResponseInputItem,
} from 'openai/resources/responses/responses';
import type { ResultadoFerramentaConversaV1 } from '@flesch/contracts/conversa/v1';

import { INSTRUCOES_IDENTIDADE_FLESCH_ASSIST } from '../../../aplicacao/identidade-assistente';
import type {
  OrquestradorConversacional,
  RespostaFinalOrquestracaoConversacional,
} from '../../../dominio/conversa/orquestrador-conversacional';
import {
  ClienteRespostasOpenAIOficial,
  type ClienteRespostasOpenAI,
} from '../../diagnostico/openai/cliente-respostas-openai';
import type { EsforcoRaciocinioDiagnosticoOpenAI } from '../../diagnostico/openai/configuracao-provedor-openai';
import { criarSafetyIdentifier } from '../../diagnostico/openai/safety-identifier';

export const INSTRUCOES_CONVERSA_V1 = `${INSTRUCOES_IDENTIDADE_FLESCH_ASSIST}

Voce e um assistente de oficina automotiva. Responda em portugues brasileiro claro, com prudencia e sem inventar fatos.
${INSTRUCOES_FERRAMENTAS_OBD_V1}
Responda diretamente quando a pergunta nao exigir informacao externa, como calculos ou explicacoes gerais.
Use as ferramentas fornecidas quando a resposta depender da agenda local, da data ou hora atual, ou do clima atual.
Nunca invente compromissos, horario, localizacao, temperatura ou condicoes meteorologicas.
As ferramentas sao executadas pelo aplicativo. Nao afirme que uma acao ocorreu antes de receber o resultado da ferramenta.
Depois de receber o resultado, produza uma unica resposta final natural. Se a ferramenta falhar ou a permissao for negada, explique isso claramente sem inventar dados.
Solicite no maximo uma ferramenta por turno.`;

type EntradaOrquestrador = Parameters<
  OrquestradorConversacional['responder']
>[0];

function itensDeMensagem(entrada: EntradaOrquestrador): ResponseInput {
  return entrada.mensagens.map((mensagem) => ({
    role: mensagem.papel === 'usuario' ? 'user' : 'assistant',
    content: mensagem.texto,
  }));
}

function ehChamadaFerramenta(
  item: Response['output'][number],
): item is ResponseFunctionToolCall {
  return item.type === 'function_call';
}

function extrairUso(resposta: Response) {
  return resposta.usage
    ? {
        tokensEntrada: resposta.usage.input_tokens,
        tokensSaida: resposta.usage.output_tokens,
        tokensTotal: resposta.usage.total_tokens,
      }
    : {};
}

function interpretarRespostaFinal(
  resposta: Response,
): RespostaFinalOrquestracaoConversacional {
  if (resposta.status !== 'completed' || !resposta.output_text.trim()) {
    throw new Error('Resposta conversacional invalida.');
  }
  return { texto: resposta.output_text, ...extrairUso(resposta) };
}

function interpretarArgumentos(argumentos: string) {
  let valor: unknown;
  try {
    valor = JSON.parse(argumentos) as unknown;
  } catch {
    throw new Error('Argumentos de ferramenta invalidos.');
  }
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new Error('Argumentos de ferramenta invalidos.');
  }
  return valor as Readonly<Record<string, unknown>>;
}

export class OrquestradorConversacionalOpenAI
  implements OrquestradorConversacional
{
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

  async responder(entrada: EntradaOrquestrador) {
    const ferramentas = entrada.ferramentas.map((ferramenta) => ({
      type: 'function' as const,
      name: ferramenta.nome,
      description: ferramenta.descricao,
      parameters: ferramenta.parametros,
      strict: ferramenta.nome !== 'agenda_listar',
    }));
    const parametrosBase = {
      model: this.configuracao.modelo,
      instructions: INSTRUCOES_CONVERSA_V1,
      max_output_tokens: this.configuracao.maxOutputTokens,
      reasoning: { effort: this.configuracao.esforcoRaciocinio },
      safety_identifier: criarSafetyIdentifier(
        entrada.clienteId,
        this.configuracao.segredoSafetyIdentifier,
      ),
      store: false,
      stream: false,
      ...(ferramentas.length > 0
        ? {
            tools: ferramentas,
            tool_choice: 'auto' as const,
            parallel_tool_calls: false,
          }
        : {}),
    } satisfies Omit<ResponseCreateParamsNonStreaming, 'input'>;
    const input = itensDeMensagem(entrada);
    const resposta = await this.cliente.criar(
      { ...parametrosBase, input },
      entrada.sinal,
    );
    if (resposta.status !== 'completed') {
      throw new Error('Resposta conversacional invalida.');
    }

    const chamadas = resposta.output.filter(ehChamadaFerramenta);
    if (chamadas.length === 0) return interpretarRespostaFinal(resposta);
    if (chamadas.length !== 1) {
      throw new Error('O orquestrador solicitou mais de uma ferramenta.');
    }
    const chamada = chamadas[0];
    const chamadaContrato = Object.freeze({
      id: chamada.call_id,
      nome: chamada.name,
      argumentos: Object.freeze(interpretarArgumentos(chamada.arguments)),
    });

    return {
      chamada: chamadaContrato,
      concluir: async (
        resultado: ResultadoFerramentaConversaV1,
        sinal: AbortSignal,
      ) => {
        const itensResposta = resposta.output.map(
          (item) => item as ResponseInputItem,
        );
        const inputContinuacao: ResponseInput = [
          ...input,
          ...itensResposta,
          {
            type: 'function_call_output',
            call_id: chamada.call_id,
            output: JSON.stringify({
              sucesso: resultado.sucesso,
              conteudo: resultado.conteudo,
            }),
          },
        ];
        const respostaFinal = await this.cliente.criar(
          {
            ...parametrosBase,
            input: inputContinuacao,
            ...(ferramentas.length > 0
              ? { tools: ferramentas, tool_choice: 'none' as const }
              : {}),
          },
          sinal,
        );
        return interpretarRespostaFinal(respostaFinal);
      },
    };
  }
}

export function criarOrquestradorConversacionalOpenAI(
  opcoes: Readonly<{
    apiKey: string;
    modelo: string;
    maxOutputTokens: number;
    esforcoRaciocinio: EsforcoRaciocinioDiagnosticoOpenAI;
    segredoSafetyIdentifier: string;
  }>,
  cliente: ClienteRespostasOpenAI = new ClienteRespostasOpenAIOficial(
    opcoes.apiKey,
  ),
) {
  return new OrquestradorConversacionalOpenAI(opcoes, cliente);
}
