export type {
  CabecalhosCredenciaisBackend,
  ProvedorCredenciaisBackend,
} from './autenticacao-backend';
export type { ConfiguracaoPortaDiagnosticoHttp } from './configuracao-porta-http';
export {
  TAMANHO_MAXIMO_RESPOSTA_PADRAO_BYTES,
  TIMEOUT_DIAGNOSTICO_PADRAO_MS,
} from './configuracao-porta-http';
export { criarPortaDiagnosticoHttp } from './criar-porta-diagnostico-http';
