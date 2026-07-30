import type { ProvedorCredenciaisBackend } from './autenticacao-backend';
import type { FetchDiagnostico } from './tipos-http';

export const TIMEOUT_DIAGNOSTICO_PADRAO_MS = 45_000;
export const TAMANHO_MAXIMO_RESPOSTA_PADRAO_BYTES = 512 * 1_024;

export type ConfiguracaoPortaDiagnosticoHttp = Readonly<{
  urlBase: string;
  provedorCredenciais: ProvedorCredenciaisBackend;
  timeoutMs?: number;
  tamanhoMaximoRespostaBytes?: number;
  fetch?: FetchDiagnostico;
}>;

export type ConfiguracaoPortaDiagnosticoHttpNormalizada = Readonly<{
  urlBase: string;
  provedorCredenciais: ProvedorCredenciaisBackend;
  timeoutMs: number;
  tamanhoMaximoRespostaBytes: number;
  fetch: FetchDiagnostico;
}>;

function validarInteiroPositivo(
  valor: number,
  nome: string,
): number {
  if (!Number.isInteger(valor) || valor <= 0) {
    throw new Error(`${nome} deve ser um inteiro positivo.`);
  }
  return valor;
}

function normalizarUrlBase(valor: string): string {
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    throw new Error('urlBase deve ser uma URL absoluta.');
  }

  const localhost =
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.hostname === '[::1]';
  if (url.protocol !== 'https:' && !(localhost && url.protocol === 'http:')) {
    throw new Error('urlBase deve usar HTTPS fora de localhost.');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('urlBase não deve conter credenciais, query ou fragmento.');
  }

  return url.toString().replace(/\/+$/, '');
}

export function normalizarConfiguracaoPortaDiagnosticoHttp(
  configuracao: ConfiguracaoPortaDiagnosticoHttp,
): ConfiguracaoPortaDiagnosticoHttpNormalizada {
  if (
    !configuracao.provedorCredenciais ||
    typeof configuracao.provedorCredenciais.obterCabecalhos !== 'function'
  ) {
    throw new Error('provedorCredenciais inválido.');
  }

  const fetchConfigurado = configuracao.fetch ?? globalThis.fetch;
  if (typeof fetchConfigurado !== 'function') {
    throw new Error('fetch não está disponível.');
  }

  return {
    urlBase: normalizarUrlBase(configuracao.urlBase),
    provedorCredenciais: configuracao.provedorCredenciais,
    timeoutMs: validarInteiroPositivo(
      configuracao.timeoutMs ?? TIMEOUT_DIAGNOSTICO_PADRAO_MS,
      'timeoutMs',
    ),
    tamanhoMaximoRespostaBytes: validarInteiroPositivo(
      configuracao.tamanhoMaximoRespostaBytes ??
        TAMANHO_MAXIMO_RESPOSTA_PADRAO_BYTES,
      'tamanhoMaximoRespostaBytes',
    ),
    fetch: fetchConfigurado,
  };
}
