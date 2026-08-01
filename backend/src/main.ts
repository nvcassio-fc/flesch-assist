import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from '@flesch/contracts/diagnostico/v1';

export {
  composicaoBackendEstaPronta,
  criarComposicaoBackend,
} from './composicao/composicao-backend';
export type { ProvedorDiagnostico } from './dominio/diagnostico/provedor-diagnostico';
export type { ResultadoInternoProvedorDiagnostico } from './dominio/diagnostico/resultado-interno-provedor-diagnostico';
export type { AutenticadorRequisicao } from './http/autenticacao/autenticador-requisicao';
export { criarServidorHttp } from './http/criar-servidor-http';
export {
  criarProvedorDiagnosticoOpenAI,
  ESFORCO_RACIOCINIO_DIAGNOSTICO_PADRAO,
  MAX_OUTPUT_TOKENS_DIAGNOSTICO_PADRAO,
  MODELO_DIAGNOSTICO_OPENAI_PADRAO,
} from './infra/diagnostico/openai';
export type {
  EsforcoRaciocinioDiagnosticoOpenAI,
  OpcoesProvedorDiagnosticoOpenAI,
} from './infra/diagnostico/openai';

const resumoFundacao = {
  etapa: '3.1.3C',
  contratoDiagnostico: VERSAO_CONTRATO_DIAGNOSTICO_V1,
  adaptadorHttp: 'node:http',
  provedorOpenAI: 'disponivel_nao_composto',
  chamadaExternaNoSmokeTest: false,
};

process.stdout.write(`${JSON.stringify(resumoFundacao)}\n`);
