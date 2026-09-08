import { MODELO_REALTIME_V1 } from '@flesch/contracts/realtime/v1';
import { describe, expect, it, vi } from 'vitest';

import { criarSafetyIdentifier } from '../../../src/infra/diagnostico/openai/safety-identifier';
import {
  DURACAO_CLIENT_SECRET_REALTIME_SEGUNDOS,
  GeradorSessaoRealtimeOpenAI,
  INSTRUCOES_REALTIME_V1,
  URL_CLIENT_SECRETS_REALTIME_OPENAI,
} from '../../../src/infra/realtime/openai/gerador-sessao-realtime-openai';

const API_KEY_TESTE = 'chave-openai-de-teste-nao-real-com-mais-de-32-bytes';
const SEGREDO_HMAC_TESTE = 'hmac-de-teste-nao-real-com-mais-de-32-bytes';

function criarGerador(fetch: typeof globalThis.fetch) {
  return new GeradorSessaoRealtimeOpenAI({
    apiKey: API_KEY_TESTE,
    segredoSafetyIdentifier: SEGREDO_HMAC_TESTE,
    timeoutMs: 1_000,
    fetch,
  });
}

describe('gerador de sessão Realtime OpenAI', () => {
  it('cria client secret com configuração speech-to-speech segura', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          value: 'client-secret-efemero-de-teste',
          expires_at: 1_800_000_000,
          session: { type: 'realtime', model: MODELO_REALTIME_V1 },
        }),
        { status: 200 },
      ),
    );
    const gerador = criarGerador(fetch);

    const sessao = await gerador.gerar({
      clienteId: 'cliente-teste',
      sinal: new AbortController().signal,
    });

    expect(fetch).toHaveBeenCalledOnce();
    const [url, opcoes] = fetch.mock.calls[0];
    expect(url).toBe(URL_CLIENT_SECRETS_REALTIME_OPENAI);
    expect(opcoes?.headers).toMatchObject({
      Authorization: `Bearer ${API_KEY_TESTE}`,
      'OpenAI-Safety-Identifier': criarSafetyIdentifier(
        'cliente-teste',
        SEGREDO_HMAC_TESTE,
      ),
    });
    const corpo = JSON.parse(String(opcoes?.body));
    expect(corpo).toMatchObject({
      expires_after: {
        anchor: 'created_at',
        seconds: DURACAO_CLIENT_SECRET_REALTIME_SEGUNDOS,
      },
      session: {
        type: 'realtime',
        model: 'gpt-realtime-2.1',
        output_modalities: ['audio'],
        instructions: INSTRUCOES_REALTIME_V1,
        audio: {
          input: {
            turn_detection: {
              type: 'semantic_vad',
              eagerness: 'low',
              create_response: true,
              interrupt_response: true,
            },
          },
        },
      },
    });
    expect(sessao).toEqual({
      clientSecret: 'client-secret-efemero-de-teste',
      expiresAt: 1_800_000_000,
      model: MODELO_REALTIME_V1,
    });
    expect(JSON.stringify(sessao)).not.toContain(API_KEY_TESTE);
    expect(JSON.stringify(sessao)).not.toContain(SEGREDO_HMAC_TESTE);
  });

  it('recusa resposta incompatível sem propagar o corpo recebido', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(JSON.stringify({ value: 'incompleto' }), { status: 200 }),
    );

    await expect(
      criarGerador(fetch).gerar({
        clienteId: 'cliente-teste',
        sinal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ tipo: 'resposta_invalida' });
  });

  it('mapeia rate limit da OpenAI sem expor a resposta externa', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response('detalhe externo sensível', { status: 429 }),
    );

    await expect(
      criarGerador(fetch).gerar({
        clienteId: 'cliente-teste',
        sinal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ tipo: 'limite_atingido' });
  });
});
