import { describe, expect, it } from 'vitest';

import { carregarConfiguracaoAmbiente, ErroConfiguracaoBackend } from '../../src/configuracao/configuracao-ambiente';
import { AutenticadorTokenEstatico } from '../../src/http/autenticacao/autenticador-token-estatico';
import { calcularCustoMicroUsd } from '../../src/operacional/custo';
import { LimiteConcorrenciaMemoria } from '../../src/operacional/limite-concorrencia';
import { OrcamentoInternoMemoria } from '../../src/operacional/orcamento';
import { RateLimiterMemoria } from '../../src/operacional/rate-limiter';

const ambienteValido = {
  NODE_ENV: 'test', PORT: '3000', BACKEND_AUTH_STRATEGY: 'static_bearer',
  BACKEND_AUTH_STATIC_TOKEN: 'auth-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', BACKEND_AUTH_CLIENT_ID: 'homologacao',
  OPENAI_API_KEY: 'openai-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', OPENAI_SAFETY_HMAC_SECRET: 'hmac-cccccccccccccccccccccccccccccccc',
  OPENAI_INPUT_PRICE_MICRO_USD_PER_MILLION: '1000000', OPENAI_OUTPUT_PRICE_MICRO_USD_PER_MILLION: '2000000',
} as const;

describe('controles operacionais da etapa 3.1.3D', () => {
  it('carrega configuração segura e bloqueia ausência de autenticação', () => {
    expect(carregarConfiguracaoAmbiente(ambienteValido).authStrategy).toBe('static_bearer');
    expect(() => carregarConfiguracaoAmbiente({ ...ambienteValido, BACKEND_AUTH_STRATEGY: undefined })).toThrow(ErroConfiguracaoBackend);
  });

  it('não inclui valor secreto no erro de configuração', () => {
    const segredo = 'curto-e-sensivel';
    try { carregarConfiguracaoAmbiente({ ...ambienteValido, BACKEND_AUTH_STATIC_TOKEN: segredo }); } catch (erro) {
      expect(String(erro)).not.toContain(segredo);
    }
  });

  it('autentica bearer token com identidade configurada', async () => {
    const token = ambienteValido.BACKEND_AUTH_STATIC_TOKEN;
    const autenticador = new AutenticadorTokenEstatico(token, 'cliente');
    const base = { metodo: 'POST', rota: '/rota', idCorrelacao: 'c', requestId: 'r', sinal: new AbortController().signal };
    await expect(autenticador.autenticar({ ...base, cabecalhos: { authorization: `Bearer ${token}` } })).resolves.toEqual({ autenticado: true, identidade: { clienteId: 'cliente' } });
    await expect(autenticador.autenticar({ ...base, cabecalhos: {} })).resolves.toMatchObject({ autenticado: false });
  });

  it('limita por cliente sem compartilhar a janela entre identidades', () => {
    const limite = new RateLimiterMemoria(1, 1000);
    expect(limite.consumir('a', 0).permitido).toBe(true);
    expect(limite.consumir('a', 1).permitido).toBe(false);
    expect(limite.consumir('b', 1).permitido).toBe(true);
  });

  it('libera concorrência de forma idempotente', () => {
    const limite = new LimiteConcorrenciaMemoria(1); const liberar = limite.tentarAdquirir();
    expect(limite.tentarAdquirir()).toBeUndefined(); liberar?.(); liberar?.(); expect(limite.emUso()).toBe(0);
  });

  it('aplica orçamento em memória e calcula custo com arredondamento conservador', () => {
    expect(calcularCustoMicroUsd(1, 1, { entradaMicroUsdPorMilhao: 1, saidaMicroUsdPorMilhao: 1 })).toBe(1);
    const orcamento = new OrcamentoInternoMemoria(10, 1000);
    expect(orcamento.tentarReservar(10, 0)).toBe(true);
    expect(orcamento.tentarReservar(1, 1)).toBe(false);
  });
});
