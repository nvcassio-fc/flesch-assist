import {
  MODELO_REALTIME_V1,
} from '@flesch/contracts/realtime/v1';

import { INSTRUCOES_IDENTIDADE_FLESCH_ASSIST } from '../../../aplicacao/identidade-assistente';
import type {
  EntradaGeracaoSessaoRealtime,
  GeradorSessaoRealtime,
  SessaoRealtimeEfemera,
} from '../../../dominio/realtime/gerador-sessao-realtime';
import { criarSafetyIdentifier } from '../../diagnostico/openai/safety-identifier';

export const URL_CLIENT_SECRETS_REALTIME_OPENAI =
  'https://api.openai.com/v1/realtime/client_secrets';

export const INSTRUCOES_REALTIME_V1 =
  `${INSTRUCOES_IDENTIDADE_FLESCH_ASSIST}

Responda sempre em português brasileiro, com fala natural, objetiva e prudente. Não invente fatos nem afirme ter executado ações externas. Quando uma ação externa for necessária, explique claramente essa limitação.`;

export const DURACAO_CLIENT_SECRET_REALTIME_SEGUNDOS = 600;

type FetchRealtimeOpenAI = (
  entrada: string,
  opcoes?: RequestInit,
) => Promise<Response>;

export type ConfiguracaoGeradorSessaoRealtimeOpenAI = Readonly<{
  apiKey: string;
  segredoSafetyIdentifier: string;
  timeoutMs: number;
  fetch?: FetchRealtimeOpenAI;
}>;

export type TipoFalhaGeracaoSessaoRealtime =
  | 'limite_atingido'
  | 'tempo_limite'
  | 'resposta_invalida'
  | 'servico_indisponivel';

export class ErroGeracaoSessaoRealtime extends Error {
  constructor(readonly tipo: TipoFalhaGeracaoSessaoRealtime) {
    super('Não foi possível criar a sessão Realtime.');
    this.name = 'ErroGeracaoSessaoRealtime';
  }
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function interpretarResposta(valor: unknown): SessaoRealtimeEfemera {
  if (
    !ehObjeto(valor) ||
    typeof valor.value !== 'string' ||
    valor.value.trim().length < 16 ||
    !Number.isSafeInteger(valor.expires_at) ||
    (valor.expires_at as number) <= 0 ||
    !ehObjeto(valor.session) ||
    valor.session.type !== 'realtime' ||
    valor.session.model !== MODELO_REALTIME_V1
  ) {
    throw new ErroGeracaoSessaoRealtime('resposta_invalida');
  }

  return Object.freeze({
    clientSecret: valor.value,
    expiresAt: valor.expires_at as number,
    model: MODELO_REALTIME_V1,
  });
}

export class GeradorSessaoRealtimeOpenAI implements GeradorSessaoRealtime {
  readonly disponivel = true;
  private readonly fetch: FetchRealtimeOpenAI;

  constructor(
    private readonly configuracao: ConfiguracaoGeradorSessaoRealtimeOpenAI,
  ) {
    this.fetch = configuracao.fetch ?? globalThis.fetch;
  }

  async gerar(
    entrada: EntradaGeracaoSessaoRealtime,
  ): Promise<SessaoRealtimeEfemera> {
    const controlador = new AbortController();
    let expirou = false;
    const cancelar = () => controlador.abort();
    entrada.sinal.addEventListener('abort', cancelar, { once: true });
    const temporizador = setTimeout(() => {
      expirou = true;
      controlador.abort();
    }, this.configuracao.timeoutMs);

    try {
      const resposta = await this.fetch(URL_CLIENT_SECRETS_REALTIME_OPENAI, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.configuracao.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Safety-Identifier': criarSafetyIdentifier(
            entrada.clienteId,
            this.configuracao.segredoSafetyIdentifier,
          ),
        },
        body: JSON.stringify({
          expires_after: {
            anchor: 'created_at',
            seconds: DURACAO_CLIENT_SECRET_REALTIME_SEGUNDOS,
          },
          session: {
            type: 'realtime',
            model: MODELO_REALTIME_V1,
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
        }),
        signal: controlador.signal,
      });

      if (!resposta.ok) {
        throw new ErroGeracaoSessaoRealtime(
          resposta.status === 429
            ? 'limite_atingido'
            : 'servico_indisponivel',
        );
      }

      return interpretarResposta(await resposta.json());
    } catch (erro) {
      if (entrada.sinal.aborted) {
        throw new DOMException('Operação cancelada.', 'AbortError');
      }
      if (expirou) throw new ErroGeracaoSessaoRealtime('tempo_limite');
      if (erro instanceof ErroGeracaoSessaoRealtime) throw erro;
      throw new ErroGeracaoSessaoRealtime('servico_indisponivel');
    } finally {
      clearTimeout(temporizador);
      entrada.sinal.removeEventListener('abort', cancelar);
    }
  }
}

export function criarGeradorSessaoRealtimeOpenAI(
  configuracao: ConfiguracaoGeradorSessaoRealtimeOpenAI,
) {
  return new GeradorSessaoRealtimeOpenAI(configuracao);
}
