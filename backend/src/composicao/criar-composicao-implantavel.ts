import type { ConfiguracaoAmbienteBackend } from '../configuracao/configuracao-ambiente';
import { AutenticadorTokenEstatico } from '../http/autenticacao/autenticador-token-estatico';
import { criarProvedorDiagnosticoOpenAI } from '../infra/diagnostico/openai';
import { criarOrquestradorConversacionalOpenAI } from '../infra/conversa/openai/orquestrador-conversacional-openai';
import { criarGeradorSessaoRealtimeOpenAI } from '../infra/realtime/openai/gerador-sessao-realtime-openai';
import { MetricasBackendMemoria } from '../observabilidade/metricas-backend';
import { ProvedorDiagnosticoObservavel } from '../observabilidade/provedor-observavel';
import { RegistroOperacionalJson } from '../observabilidade/registro-json';
import { calcularCustoMicroUsd } from '../operacional/custo';
import { LimiteConcorrenciaMemoria } from '../operacional/limite-concorrencia';
import { OrcamentoInternoMemoria } from '../operacional/orcamento';
import { RateLimiterMemoria } from '../operacional/rate-limiter';
import { criarComposicaoBackend, type EstadoCicloVida } from './composicao-backend';

export function criarComposicaoImplantavel(config: ConfiguracaoAmbienteBackend, cicloVida: EstadoCicloVida) {
  const precos = { entradaMicroUsdPorMilhao: config.inputPriceMicroUsdPerMillion, saidaMicroUsdPorMilhao: config.outputPriceMicroUsdPerMillion };
  const custoMaximo = calcularCustoMicroUsd(config.conversationMaxInputTokens, config.openaiMaxOutputTokens, {
    entradaMicroUsdPorMilhao: config.inputPriceMicroUsdPerMillion,
    saidaMicroUsdPorMilhao: config.outputPriceMicroUsdPerMillion,
  });
  const metricas = new MetricasBackendMemoria();
  const provedor = new ProvedorDiagnosticoObservavel(
    criarProvedorDiagnosticoOpenAI({ apiKey: config.openaiApiKey, segredoSafetyIdentifier: config.safetyHmacSecret, modelo: config.openaiModel, maxOutputTokens: config.openaiMaxOutputTokens, esforcoRaciocinio: config.openaiReasoningEffort }),
    metricas,
    precos,
  );
  return criarComposicaoBackend({
    autenticador: new AutenticadorTokenEstatico(config.authToken, config.authClientId),
    provedor,
    deadlineMs: config.deadlineMs, registroOperacional: new RegistroOperacionalJson(), metricas,
    rateLimiter: new RateLimiterMemoria(config.rateLimitMax, config.rateLimitWindowMs), limiteConcorrencia: new LimiteConcorrenciaMemoria(config.maxConcurrency),
    orcamento: new OrcamentoInternoMemoria(config.budgetMaxCostMicroUsd, config.budgetWindowMs), custoMaximoPorRequisicaoMicroUsd: Math.max(1, custoMaximo), cicloVida,
    orquestradorConversacional: criarOrquestradorConversacionalOpenAI({ apiKey: config.openaiApiKey, modelo: config.openaiModel, maxOutputTokens: config.openaiMaxOutputTokens, esforcoRaciocinio: config.openaiReasoningEffort, segredoSafetyIdentifier: config.safetyHmacSecret }),
    maxMensagensHistoricoConversa: config.conversationHistoryMaxMessages,
    maxTokensEntradaConversa: config.conversationMaxInputTokens,
    segredoChaveRepositorioConversas: config.safetyHmacSecret,
    geradorSessaoRealtime: criarGeradorSessaoRealtimeOpenAI({
      apiKey: config.openaiApiKey,
      segredoSafetyIdentifier: config.safetyHmacSecret,
      timeoutMs: config.deadlineMs,
    }),
  });
}
