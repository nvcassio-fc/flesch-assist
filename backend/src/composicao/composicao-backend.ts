import { CasoDeUsoAnalisarDiagnostico } from '../aplicacao/diagnostico/caso-de-uso-analisar-diagnostico';
import { CasoDeUsoResponderConversa, type ExecutorConversa } from '../aplicacao/conversa/caso-de-uso-responder-conversa';
import { OrquestradorConversacionalIndisponivel, type OrquestradorConversacional } from '../dominio/conversa/orquestrador-conversacional';
import type { RepositorioConversas } from '../dominio/conversa/repositorio-conversas';
import {
  GeradorSessaoRealtimeIndisponivel,
  type GeradorSessaoRealtime,
} from '../dominio/realtime/gerador-sessao-realtime';
import { RepositorioConversasMemoria } from '../infra/conversa/repositorio-conversas-memoria';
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
  casoDeUsoConversa: ExecutorConversa;
  orquestradorConversacional: OrquestradorConversacional;
  repositorioConversas: RepositorioConversas;
  geradorSessaoRealtime: GeradorSessaoRealtime;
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
  orquestradorConversacional?: OrquestradorConversacional;
  repositorioConversas?: RepositorioConversas;
  maxMensagensHistoricoConversa?: number;
  maxTokensEntradaConversa?: number;
  segredoChaveRepositorioConversas?: string;
  geradorSessaoRealtime?: GeradorSessaoRealtime;
}>;

export function criarComposicaoBackend(opcoes: OpcoesComposicaoBackend): ComposicaoBackend {
  const orquestradorConversacional = opcoes.orquestradorConversacional ?? new OrquestradorConversacionalIndisponivel();
  const repositorioConversas = opcoes.repositorioConversas ?? new RepositorioConversasMemoria(opcoes.maxMensagensHistoricoConversa ?? 20);
  const segredoChaveRepositorioConversas = opcoes.segredoChaveRepositorioConversas ?? 'composicao-local-fail-closed-nao-implantavel';
  const geradorSessaoRealtime =
    opcoes.geradorSessaoRealtime ?? new GeradorSessaoRealtimeIndisponivel();
  return {
    autenticador: opcoes.autenticador,
    provedor: opcoes.provedor,
    casoDeUso: new CasoDeUsoAnalisarDiagnostico(opcoes.provedor, new PoliticaSegurancaDiagnosticoV1(), opcoes.deadlineMs),
    casoDeUsoConversa: new CasoDeUsoResponderConversa(orquestradorConversacional, repositorioConversas, {
      deadlineMs: opcoes.deadlineMs ?? 40_000,
      maxMensagensHistorico: opcoes.maxMensagensHistoricoConversa ?? 20,
      maxTokensEntrada: opcoes.maxTokensEntradaConversa ?? 8_000,
      segredoChaveRepositorio: segredoChaveRepositorioConversas,
    }),
    orquestradorConversacional,
    repositorioConversas,
    geradorSessaoRealtime,
    registroOperacional: opcoes.registroOperacional ?? registroOperacionalNulo,
    metricas: opcoes.metricas ?? new MetricasBackendMemoria(),
    rateLimiter: opcoes.rateLimiter ?? new RateLimiterMemoria(Number.MAX_SAFE_INTEGER, 60_000),
    limiteConcorrencia: opcoes.limiteConcorrencia ?? new LimiteConcorrenciaMemoria(Number.MAX_SAFE_INTEGER),
    orcamento: opcoes.orcamento ?? new OrcamentoInternoMemoria(Number.MAX_SAFE_INTEGER, 60_000),
    custoMaximoPorRequisicaoMicroUsd: opcoes.custoMaximoPorRequisicaoMicroUsd ?? 1,
    cicloVida: opcoes.cicloVida ?? { pronto: () => true, encerrando: () => false },
  };
}

export function composicaoRealtimeEstaPronta(composicao: ComposicaoBackend) {
  return composicaoBackendEstaPronta(composicao)
    && typeof composicao?.geradorSessaoRealtime?.gerar === 'function'
    && composicao.geradorSessaoRealtime.disponivel !== false;
}

export function composicaoConversaEstaPronta(composicao: ComposicaoBackend) {
  return composicaoBackendEstaPronta(composicao)
    && typeof composicao?.casoDeUsoConversa?.executar === 'function'
    && typeof composicao?.orquestradorConversacional?.responder === 'function'
    && (composicao.orquestradorConversacional as { disponivel?: boolean }).disponivel !== false
    && typeof composicao?.repositorioConversas?.obter === 'function'
    && typeof composicao?.repositorioConversas?.salvarTurno === 'function';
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
