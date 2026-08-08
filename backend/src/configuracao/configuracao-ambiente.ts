import type { EsforcoRaciocinioDiagnosticoOpenAI } from '../infra/diagnostico/openai';

export type ConfiguracaoAmbienteBackend = Readonly<{
  nodeEnv: 'development' | 'test' | 'production'; host: string; port: number;
  shutdownTimeoutMs: number; deadlineMs: number; limiteCorpoBytes: number;
  openaiApiKey: string; openaiModel: string; openaiMaxOutputTokens: number;
  openaiReasoningEffort: EsforcoRaciocinioDiagnosticoOpenAI; safetyHmacSecret: string;
  authStrategy: 'static_bearer'; authToken: string; authClientId: string;
  maxConcurrency: number; rateLimitMax: number; rateLimitWindowMs: number;
  budgetWindowMs: number; budgetMaxCostMicroUsd: number;
  inputPriceMicroUsdPerMillion: number; outputPriceMicroUsdPerMillion: number;
  conversationHistoryMaxMessages: number; conversationMaxInputTokens: number;
}>;

export class ErroConfiguracaoBackend extends Error {
  constructor(variavel: string, regra: string) { super(`${variavel}: ${regra}`); this.name = 'ErroConfiguracaoBackend'; }
}

type Ambiente = Readonly<Record<string, string | undefined>>;
const PROIBIDOS = new Set(['change-me', 'changeme', 'example', 'secret', 'token']);

function texto(env: Ambiente, nome: string) {
  const valor = env[nome]?.trim();
  if (!valor) throw new ErroConfiguracaoBackend(nome, 'deve ser informada');
  return valor;
}
function segredo(env: Ambiente, nome: string) {
  const valor = texto(env, nome);
  if (Buffer.byteLength(valor, 'utf8') < 32) throw new ErroConfiguracaoBackend(nome, 'deve possuir pelo menos 32 bytes');
  if (PROIBIDOS.has(valor.toLowerCase())) throw new ErroConfiguracaoBackend(nome, 'não pode usar valor de exemplo');
  return valor;
}
function inteiro(env: Ambiente, nome: string, padrao: number, maximo = Number.MAX_SAFE_INTEGER) {
  const bruto = env[nome]; const valor = bruto === undefined ? padrao : Number(bruto);
  if (!Number.isSafeInteger(valor) || valor <= 0 || valor > maximo) throw new ErroConfiguracaoBackend(nome, `deve ser inteiro entre 1 e ${maximo}`);
  return valor;
}

export function carregarConfiguracaoAmbiente(env: Ambiente): ConfiguracaoAmbienteBackend {
  const nodeEnv = texto(env, 'NODE_ENV');
  if (!['development', 'test', 'production'].includes(nodeEnv)) throw new ErroConfiguracaoBackend('NODE_ENV', 'valor não suportado');
  const authStrategy = texto(env, 'BACKEND_AUTH_STRATEGY');
  if (authStrategy !== 'static_bearer') throw new ErroConfiguracaoBackend('BACKEND_AUTH_STRATEGY', 'deve selecionar uma estratégia segura suportada');
  const openaiApiKey = segredo(env, 'OPENAI_API_KEY');
  const safetyHmacSecret = segredo(env, 'OPENAI_SAFETY_HMAC_SECRET');
  const authToken = segredo(env, 'BACKEND_AUTH_STATIC_TOKEN');
  if (new Set([openaiApiKey, safetyHmacSecret, authToken]).size !== 3) throw new ErroConfiguracaoBackend('segredos', 'API key, HMAC e token de autenticação devem ser distintos');
  const effort = env.OPENAI_REASONING_EFFORT?.trim() ?? 'low';
  if (!['none', 'low', 'medium', 'high'].includes(effort)) throw new ErroConfiguracaoBackend('OPENAI_REASONING_EFFORT', 'valor não suportado');
  return {
    nodeEnv: nodeEnv as ConfiguracaoAmbienteBackend['nodeEnv'], host: env.HOST?.trim() || '127.0.0.1', port: inteiro(env, 'PORT', 3000, 65_535),
    shutdownTimeoutMs: inteiro(env, 'BACKEND_SHUTDOWN_TIMEOUT_MS', 10_000, 60_000), deadlineMs: inteiro(env, 'BACKEND_REQUEST_DEADLINE_MS', 40_000, 120_000),
    limiteCorpoBytes: inteiro(env, 'BACKEND_BODY_LIMIT_BYTES', 32 * 1024, 1024 * 1024), openaiApiKey,
    openaiModel: env.OPENAI_MODEL?.trim() || 'gpt-5.6-luna', openaiMaxOutputTokens: inteiro(env, 'OPENAI_MAX_OUTPUT_TOKENS', 8000, 16_000),
    openaiReasoningEffort: effort as EsforcoRaciocinioDiagnosticoOpenAI, safetyHmacSecret, authStrategy, authToken,
    authClientId: texto(env, 'BACKEND_AUTH_CLIENT_ID'), maxConcurrency: inteiro(env, 'DIAGNOSTIC_MAX_CONCURRENCY', 2, 100),
    rateLimitMax: inteiro(env, 'DIAGNOSTIC_RATE_LIMIT_MAX', 10, 10_000), rateLimitWindowMs: inteiro(env, 'DIAGNOSTIC_RATE_LIMIT_WINDOW_MS', 60_000, 86_400_000),
    budgetWindowMs: inteiro(env, 'DIAGNOSTIC_BUDGET_WINDOW_MS', 3_600_000, 86_400_000), budgetMaxCostMicroUsd: inteiro(env, 'DIAGNOSTIC_BUDGET_MAX_COST_MICRO_USD', 1_000_000),
    inputPriceMicroUsdPerMillion: inteiro(env, 'OPENAI_INPUT_PRICE_MICRO_USD_PER_MILLION', Number.NaN), outputPriceMicroUsdPerMillion: inteiro(env, 'OPENAI_OUTPUT_PRICE_MICRO_USD_PER_MILLION', Number.NaN),
    conversationHistoryMaxMessages: inteiro(env, 'CONVERSATION_HISTORY_MAX_MESSAGES', 20, 100),
    conversationMaxInputTokens: inteiro(env, 'CONVERSATION_MAX_INPUT_TOKENS', 8_000, 100_000),
  };
}
