import type { SolicitacaoDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';

import type {
  ContextoProvedorDiagnostico,
  ProvedorDiagnostico,
} from '../../src/dominio/diagnostico/provedor-diagnostico';
import type { ResultadoInternoProvedorDiagnostico } from '../../src/dominio/diagnostico/resultado-interno-provedor-diagnostico';
import { resultadoInternoValido } from './fixtures-diagnostico';

export type ExecutarProvedorControlado = (
  solicitacao: SolicitacaoDiagnosticoV1,
  contexto: ContextoProvedorDiagnostico,
) => Promise<ResultadoInternoProvedorDiagnostico>;

export class ProvedorDiagnosticoControlado
  implements ProvedorDiagnostico
{
  chamadas = 0;

  constructor(
    private readonly executar: ExecutarProvedorControlado = async () =>
      resultadoInternoValido,
  ) {}

  async analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    contexto: ContextoProvedorDiagnostico,
  ) {
    this.chamadas += 1;
    return this.executar(solicitacao, contexto);
  }
}
