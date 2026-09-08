import type { MODELO_REALTIME_V1 } from '@flesch/contracts/realtime/v1';

export type SessaoRealtimeEfemera = Readonly<{
  clientSecret: string;
  expiresAt: number;
  model: typeof MODELO_REALTIME_V1;
}>;

export type EntradaGeracaoSessaoRealtime = Readonly<{
  clienteId: string;
  sinal: AbortSignal;
}>;

export interface GeradorSessaoRealtime {
  readonly disponivel?: boolean;
  gerar(entrada: EntradaGeracaoSessaoRealtime): Promise<SessaoRealtimeEfemera>;
}

export class GeradorSessaoRealtimeIndisponivel
  implements GeradorSessaoRealtime
{
  readonly disponivel = false;

  async gerar(): Promise<SessaoRealtimeEfemera> {
    throw new Error('Gerador de sessão Realtime indisponível.');
  }
}
