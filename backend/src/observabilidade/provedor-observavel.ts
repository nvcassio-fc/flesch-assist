import type { SolicitacaoDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';
import type { ContextoProvedorDiagnostico, ProvedorDiagnostico } from '../dominio/diagnostico/provedor-diagnostico';
import type { MetricasBackend } from './metricas-backend';
import { calcularCustoMicroUsd, type PrecosTokens } from '../operacional/custo';

export class ProvedorDiagnosticoObservavel implements ProvedorDiagnostico {
  constructor(private readonly interno: ProvedorDiagnostico, private readonly metricas: MetricasBackend, private readonly precos: PrecosTokens) {}
  async analisar(solicitacao: SolicitacaoDiagnosticoV1, contexto: ContextoProvedorDiagnostico) {
    const resultado = await this.interno.analisar(solicitacao, contexto);
    this.metricas.incrementar('backend_provedor_chamadas_total', { resultado: resultado.tipo === 'resultado' ? 'sucesso' : resultado.falha });
    const entrada = resultado.metadados?.tokensEntrada; const saida = resultado.metadados?.tokensSaida;
    if (entrada !== undefined && saida !== undefined) {
      this.metricas.incrementar('backend_tokens_entrada_total', {}, entrada);
      this.metricas.incrementar('backend_tokens_saida_total', {}, saida);
      this.metricas.incrementar('backend_custo_micro_usd_total', {}, calcularCustoMicroUsd(entrada, saida, this.precos));
    } else {
      this.metricas.incrementar('backend_uso_tokens_desconhecido_total');
    }
    return resultado;
  }
}
