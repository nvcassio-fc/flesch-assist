import { FERRAMENTAS_CONVERSACIONAIS_V1 } from '@flesch/contracts/conversa/v1';
import { describe, expect, it } from 'vitest';
import type {
  Response,
  ResponseCreateParamsNonStreaming,
} from 'openai/resources/responses/responses';

import type { ClienteRespostasOpenAI } from '../../../src/infra/diagnostico/openai/cliente-respostas-openai';
import { OrquestradorConversacionalOpenAI } from '../../../src/infra/conversa/openai/orquestrador-conversacional-openai';

const configuracao = {
  modelo: 'modelo-teste',
  maxOutputTokens: 100,
  esforcoRaciocinio: 'low' as const,
  segredoSafetyIdentifier: 'segredo-de-testes-com-mais-de-32-bytes',
};

describe('OrquestradorConversacionalOpenAI', () => {
  it('responde diretamente sem armazenamento, streaming ou ferramenta', async () => {
    let parametros: ResponseCreateParamsNonStreaming | undefined;
    const cliente: ClienteRespostasOpenAI = {
      criar: async (entrada) => {
        parametros = entrada;
        return {
          status: 'completed',
          output: [],
          output_text: 'Resposta direta',
          usage: { input_tokens: 4, output_tokens: 2, total_tokens: 6 },
        } as unknown as Response;
      },
    };
    const orquestrador = new OrquestradorConversacionalOpenAI(
      configuracao,
      cliente,
    );
    const resultado = await orquestrador.responder({
      mensagens: [{ papel: 'usuario', texto: 'Quanto é 15% de 300?' }],
      ferramentas: [],
      clienteId: 'cliente-1',
      sinal: new AbortController().signal,
    });

    expect(resultado).toMatchObject({ texto: 'Resposta direta', tokensTotal: 6 });
    expect(parametros).toMatchObject({
      model: 'modelo-teste',
      store: false,
      stream: false,
    });
    expect(parametros).not.toHaveProperty('tools');
    expect(JSON.stringify(parametros)).not.toContain('cliente-1');
  });

  it('envia ferramentas, recebe a chamada e devolve function_call_output ao modelo', async () => {
    const parametros: ResponseCreateParamsNonStreaming[] = [];
    const cliente: ClienteRespostasOpenAI = {
      criar: async (entrada) => {
        parametros.push(entrada);
        if (parametros.length === 1) {
          return {
            status: 'completed',
            output_text: '',
            output: [
              {
                type: 'function_call',
                call_id: 'chamada-agenda-1',
                name: 'agenda_listar',
                arguments: '{"periodo":"próxima semana"}',
                status: 'completed',
              },
            ],
          } as unknown as Response;
        }
        return {
          status: 'completed',
          output: [],
          output_text: 'Você tem revisão às 14 horas.',
        } as unknown as Response;
      },
    };
    const orquestrador = new OrquestradorConversacionalOpenAI(
      configuracao,
      cliente,
    );
    const agenda = FERRAMENTAS_CONVERSACIONAIS_V1.find(
      ({ nome }) => nome === 'agenda_listar',
    )!;

    const decisao = await orquestrador.responder({
      mensagens: [{ papel: 'usuario', texto: 'O que tenho na agenda?' }],
      ferramentas: [agenda],
      clienteId: 'cliente-1',
      sinal: new AbortController().signal,
    });
    expect(decisao).toMatchObject({
      chamada: { id: 'chamada-agenda-1', nome: 'agenda_listar', argumentos: { periodo: 'próxima semana' } },
    });
    if (!('chamada' in decisao)) throw new Error('Chamada esperada.');
    const final = await decisao.concluir(
      {
        chamadaId: 'chamada-agenda-1',
        nome: 'agenda_listar',
        sucesso: true,
        conteudo: { texto: 'Hoje você tem revisão às 14 horas.' },
      },
      new AbortController().signal,
    );

    expect(final.texto).toBe('Você tem revisão às 14 horas.');
    expect(parametros[0]).toMatchObject({
      parallel_tool_calls: false,
      tool_choice: 'auto',
      tools: [expect.objectContaining({ type: 'function', name: 'agenda_listar', strict: false, parameters: expect.objectContaining({ properties: { periodo: expect.objectContaining({ type: 'string' }) } }) })],
    });
    expect(parametros[1]).toMatchObject({ tool_choice: 'none' });
    expect(parametros[1].input).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'function_call_output',
          call_id: 'chamada-agenda-1',
        }),
      ]),
    );
  });
});
