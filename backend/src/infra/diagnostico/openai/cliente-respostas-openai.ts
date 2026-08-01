import OpenAI, { type ClientOptions } from 'openai';
import type {
  Response,
  ResponseCreateParamsNonStreaming,
} from 'openai/resources/responses/responses';

export const MAX_RETRIES_AUTOMATICOS_OPENAI = 0;

export interface ClienteRespostasOpenAI {
  criar(
    parametros: ResponseCreateParamsNonStreaming,
    sinal: AbortSignal,
  ): Promise<Response>;
}

export type ClienteSdkOpenAI = Pick<OpenAI, 'responses'>;
export type FabricaSdkOpenAI = (
  opcoes: ClientOptions,
) => ClienteSdkOpenAI;

const criarSdkPadrao: FabricaSdkOpenAI = (opcoes) =>
  new OpenAI(opcoes);

export class ClienteRespostasOpenAIOficial
  implements ClienteRespostasOpenAI
{
  private readonly sdk: ClienteSdkOpenAI;

  constructor(
    apiKey: string,
    fabricaSdk: FabricaSdkOpenAI = criarSdkPadrao,
  ) {
    this.sdk = fabricaSdk({
      apiKey,
      maxRetries: MAX_RETRIES_AUTOMATICOS_OPENAI,
    });
  }

  async criar(
    parametros: ResponseCreateParamsNonStreaming,
    sinal: AbortSignal,
  ) {
    return this.sdk.responses.create(parametros, { signal: sinal });
  }
}
