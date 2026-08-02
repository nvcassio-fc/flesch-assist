export interface OrcamentoInterno {
  tentarReservar(custoMaximoMicroUsd: number, agoraMs?: number): boolean;
}

export class OrcamentoInternoMemoria implements OrcamentoInterno {
  private inicioMs = 0;
  private reservado = 0;
  constructor(private readonly maximoMicroUsd: number, private readonly janelaMs: number) {
    if (!Number.isSafeInteger(maximoMicroUsd) || maximoMicroUsd <= 0 || !Number.isInteger(janelaMs) || janelaMs <= 0) {
      throw new Error('configuração de orçamento inválida.');
    }
  }
  tentarReservar(custo: number, agoraMs = Date.now()) {
    if (agoraMs - this.inicioMs >= this.janelaMs) { this.inicioMs = agoraMs; this.reservado = 0; }
    if (!Number.isSafeInteger(custo) || custo <= 0 || this.reservado + custo > this.maximoMicroUsd) return false;
    this.reservado += custo;
    return true;
  }
}
