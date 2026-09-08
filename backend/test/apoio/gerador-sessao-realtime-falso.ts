import { MODELO_REALTIME_V1 } from '@flesch/contracts/realtime/v1';

import type {
  EntradaGeracaoSessaoRealtime,
  GeradorSessaoRealtime,
  SessaoRealtimeEfemera,
} from '../../src/dominio/realtime/gerador-sessao-realtime';

export class GeradorSessaoRealtimeFalso implements GeradorSessaoRealtime {
  readonly disponivel = true;
  readonly entradas: EntradaGeracaoSessaoRealtime[] = [];

  constructor(
    private readonly executar: (
      entrada: EntradaGeracaoSessaoRealtime,
    ) => Promise<SessaoRealtimeEfemera> = async () => ({
      clientSecret: 'efemero-de-teste-com-tamanho-suficiente',
      expiresAt: 1_800_000_000,
      model: MODELO_REALTIME_V1,
    }),
  ) {}

  async gerar(entrada: EntradaGeracaoSessaoRealtime) {
    this.entradas.push(entrada);
    return this.executar(entrada);
  }
}
