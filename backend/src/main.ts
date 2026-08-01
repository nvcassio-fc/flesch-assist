import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from '@flesch/contracts/diagnostico/v1';

export {
  composicaoBackendEstaPronta,
  criarComposicaoBackend,
} from './composicao/composicao-backend';
export type { ProvedorDiagnostico } from './dominio/diagnostico/provedor-diagnostico';
export type { ResultadoInternoProvedorDiagnostico } from './dominio/diagnostico/resultado-interno-provedor-diagnostico';
export type { AutenticadorRequisicao } from './http/autenticacao/autenticador-requisicao';
export { criarServidorHttp } from './http/criar-servidor-http';

const resumoFundacao = {
  etapa: '3.1.3B',
  contratoDiagnostico: VERSAO_CONTRATO_DIAGNOSTICO_V1,
  adaptadorHttp: 'node:http',
  chamadasExternas: false,
};

process.stdout.write(`${JSON.stringify(resumoFundacao)}\n`);
