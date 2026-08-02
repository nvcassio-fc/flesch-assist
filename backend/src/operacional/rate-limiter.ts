export type ResultadoRateLimit =
  | Readonly<{ permitido: true }>
  | Readonly<{ permitido: false; tentarNovamenteEmMs: number }>;

export interface RateLimiter {
  consumir(clienteId: string, agoraMs?: number): ResultadoRateLimit;
}

type JanelaCliente = { inicioMs: number; quantidade: number };

export class RateLimiterMemoria implements RateLimiter {
  private readonly clientes = new Map<string, JanelaCliente>();

  constructor(
    private readonly maximoPorJanela: number,
    private readonly janelaMs: number,
  ) {
    if (!Number.isInteger(maximoPorJanela) || maximoPorJanela <= 0) {
      throw new Error('maximoPorJanela deve ser um inteiro positivo.');
    }
    if (!Number.isInteger(janelaMs) || janelaMs <= 0) {
      throw new Error('janelaMs deve ser um inteiro positivo.');
    }
  }

  consumir(clienteId: string, agoraMs = Date.now()): ResultadoRateLimit {
    const atual = this.clientes.get(clienteId);
    if (!atual || agoraMs - atual.inicioMs >= this.janelaMs) {
      this.clientes.set(clienteId, { inicioMs: agoraMs, quantidade: 1 });
      return { permitido: true };
    }
    if (atual.quantidade >= this.maximoPorJanela) {
      return {
        permitido: false,
        tentarNovamenteEmMs: Math.max(1, this.janelaMs - (agoraMs - atual.inicioMs)),
      };
    }
    atual.quantidade += 1;
    return { permitido: true };
  }
}
