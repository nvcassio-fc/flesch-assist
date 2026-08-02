export interface MetricasBackend {
  incrementar(nome: string, rotulos?: Readonly<Record<string, string>>, valor?: number): void;
  definir(nome: string, valor: number): void;
  snapshot(): Readonly<Record<string, number>>;
}

export class MetricasBackendMemoria implements MetricasBackend {
  private readonly valores = new Map<string, number>();
  private chave(nome: string, rotulos: Readonly<Record<string, string>> = {}) {
    const sufixo = Object.entries(rotulos).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join(',');
    return sufixo ? `${nome}{${sufixo}}` : nome;
  }
  incrementar(nome: string, rotulos: Readonly<Record<string, string>> = {}, valor = 1) {
    const chave = this.chave(nome, rotulos);
    this.valores.set(chave, (this.valores.get(chave) ?? 0) + valor);
  }
  definir(nome: string, valor: number) { this.valores.set(nome, valor); }
  snapshot() { return Object.fromEntries(this.valores); }
}
