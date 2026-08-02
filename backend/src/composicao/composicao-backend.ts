import { CasoDeUsoAnalisarDiagnostico } from '../aplicacao/diagnostico/caso-de-uso-analisar-diagnostico';
import type { AnalisadorDiagnostico } from '../aplicacao/diagnostico/caso-de-uso-analisar-diagnostico';
import { PoliticaSegurancaDiagnosticoV1 } from '../dominio/diagnostico/politica-seguranca-diagnostico';
import type { ProvedorDiagnostico } from '../dominio/diagnostico/provedor-diagnostico';
import type { AutenticadorRequisicao } from '../http/autenticacao/autenticador-requisicao';
import { MetricasBackendMemoria, type MetricasBackend } from '../observabilidade/metricas-backend';
import type { RegistroOperacional } from '../observabilidade/registro-operacional';
import { registroOperacionalNulo } from '../observabilidade/registro-operacional';
import { LimiteConcorrenciaMemoria, type LimiteConcorrencia } from '../operacional/limite-concorrencia';
import { OrcamentoInternoMemoria, type OrcamentoInterno } from '../operacional/orcamento';
import { RateLimiterMemoria, type RateLimiter } from '../operacional/rate-limiter';

export type EstadoCicloVida = Readonly<{ pronto(): boolean; encerrando(): boolean }>;

export type ComposicaoBackend = Readonly<{
  autenticador: AutenticadorRequisicao;
  casoDeUso: AnalisadorDiagnostico;
  provedor: ProvedorDiagnostico;
  registroOperacional: RegistroOperacional;
  metricas: MetricasBackend;
  rateLimiter: RateLimiter;
  limiteConcorrencia: LimiteConcorrencia;
  orcamento: OrcamentoInterno;
  custoMaximoPorRequisicaoMicroUsd: number;
  cicloVida: EstadoCicloVida;
}>;

export type OpcoesComposicaoBackend = Readonly<{
  autenticador: AutenticadorRequisicao;
  provedor: ProvedorDiagnostico;
  deadlineMs?: number;
  registroOperacional?: RegistroOperacional;
  metricas?: MetricasBackend;
  rateLimiter?: RateLimiter;
  limiteConcorrencia?: LimiteConcorrencia;
  orcamento?: OrcamentoInterno;
  custoMaximoPorRequisicaoMicroUsd?: number;
  cicloVida?: EstadoCicloVida;
}>;

export function criarComposicaoBackend(opcoes: OpcoesComposicaoBackend): ComposicaoBackend {
  return {
    autenticador: opcoes.autenticador,
    provedor: opcoes.provedor,
    casoDeUso: new CasoDeUsoAnalisarDiagnostico(opcoes.provedor, new PoliticaSegurancaDiagnosticoV1(), opcoes.deadlineMs),
    registroOperacional: opcoes.registroOperacional ?? registroOperacionalNulo,
    metricas: opcoes.metricas ?? new MetricasBackendMemoria(),
    rateLimiter: opcoes.rateLimiter ?? new RateLimiterMemoria(Number.MAX_SAFE_INTEGER, 60_000),
    limiteConcorrencia: opcoes.limiteConcorrencia ?? new LimiteConcorrenciaMemoria(Number.MAX_SAFE_INTEGER),
    orcamento: opcoes.orcamento ?? new OrcamentoInternoMemoria(Number.MAX_SAFE_INTEGER, 60_000),
    custoMaximoPorRequisicaoMicroUsd: opcoes.custoMaximoPorRequisicaoMicroUsd ?? 1,
    cicloVida: opcoes.cicloVida ?? { pronto: () => true, encerrando: () => false },
  };
}

export function composicaoBackendEstaPronta(composicao: ComposicaoBackend) {
  return typeof composicao?.autenticador?.autenticar === 'function'
    && typeof composicao?.casoDeUso?.executar === 'function'
    && typeof composicao?.provedor?.analisar === 'function'
    && typeof composicao?.registroOperacional?.registrar === 'function'
    && typeof composicao?.rateLimiter?.consumir === 'function'
    && typeof composicao?.limiteConcorrencia?.tentarAdquirir === 'function'
    && typeof composicao?.orcamento?.tentarReservar === 'function';
}
