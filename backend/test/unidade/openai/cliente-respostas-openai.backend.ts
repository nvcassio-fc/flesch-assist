import type { Response } from 'openai/resources/responses/responses';
import { describe, expect, it, vi } from 'vitest';

import {
  ClienteRespostasOpenAIOficial,
  MAX_RETRIES_AUTOMATICOS_OPENAI,
  type FabricaSdkOpenAI,
} from '../../../src/infra/diagnostico/openai/cliente-respostas-openai';

describe('ClienteRespostasOpenAIOficial', () => {
  it('cria o SDK com retries automáticos desativados e faz uma única chamada', async () => {
    const resposta = {
      status: 'completed',
      output_text: '{}',
    } as unknown as Response;
    const criarResposta = vi.fn(async () => resposta);
    const fabricaSdk = vi.fn(() => ({
      responses: { create: criarResposta },
    })) as unknown as FabricaSdkOpenAI;
    const cliente = new ClienteRespostasOpenAIOficial(
      'chave-somente-teste',
      fabricaSdk,
    );
    const controlador = new AbortController();
    const parametros = {
      model: 'modelo-teste',
      input: 'entrada',
      stream: false as const,
    };

    await expect(
      cliente.criar(parametros, controlador.signal),
    ).resolves.toBe(resposta);

    expect(MAX_RETRIES_AUTOMATICOS_OPENAI).toBe(0);
    expect(fabricaSdk).toHaveBeenCalledOnce();
    expect(fabricaSdk).toHaveBeenCalledWith({
      apiKey: 'chave-somente-teste',
      maxRetries: 0,
    });
    expect(criarResposta).toHaveBeenCalledOnce();
    expect(criarResposta).toHaveBeenCalledWith(parametros, {
      signal: controlador.signal,
    });
  });
});
