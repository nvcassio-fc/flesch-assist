import { describe, expect, it } from 'vitest';
import type { Response } from 'openai/resources/responses/responses';

import type { ClienteRespostasOpenAI } from '../../../src/infra/diagnostico/openai/cliente-respostas-openai';
import { OrquestradorConversacionalOpenAI } from '../../../src/infra/conversa/openai/orquestrador-conversacional-openai';

describe('OrquestradorConversacionalOpenAI', () => {
  it('usa Responses API sem armazenamento, streaming ou ferramentas', async () => {
    let parametros: Parameters<ClienteRespostasOpenAI['criar']>[0] | undefined;
    const cliente: ClienteRespostasOpenAI = { criar: async (entrada) => {
      parametros = entrada;
      return { status: 'completed', output_text: 'Resposta direta', usage: { input_tokens: 4, output_tokens: 2, total_tokens: 6 } } as Response;
    } };
    const orquestrador = new OrquestradorConversacionalOpenAI({ modelo: 'modelo-teste', maxOutputTokens: 100, esforcoRaciocinio: 'low', segredoSafetyIdentifier: 'segredo-de-testes-com-mais-de-32-bytes' }, cliente);
    const resultado = await orquestrador.responder({ mensagens: [{ papel: 'usuario', texto: 'Ola' }], clienteId: 'cliente-1', sinal: new AbortController().signal });
    expect(resultado).toMatchObject({ texto: 'Resposta direta', tokensTotal: 6 });
    expect(parametros).toMatchObject({ model: 'modelo-teste', store: false, stream: false });
    expect(parametros).not.toHaveProperty('tools');
    expect(JSON.stringify(parametros)).not.toContain('cliente-1');
  });
});
