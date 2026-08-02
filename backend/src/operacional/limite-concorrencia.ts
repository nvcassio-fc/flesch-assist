export interface LimiteConcorrencia {
  tentarAdquirir(): (() => void) | undefined;
  emUso(): number;
}

export class LimiteConcorrenciaMemoria implements LimiteConcorrencia {
  private quantidade = 0;

  constructor(private readonly maximo: number) {
    if (!Number.isInteger(maximo) || maximo <= 0) {
      throw new Error('maximo de concorrência deve ser um inteiro positivo.');
    }
  }

  tentarAdquirir() {
    if (this.quantidade >= this.maximo) return undefined;
    this.quantidade += 1;
    let liberado = false;
    return () => {
      if (!liberado) {
        liberado = true;
        this.quantidade -= 1;
      }
    };
  }

  emUso() { return this.quantidade; }
}
