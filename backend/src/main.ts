import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from '@flesch/contracts/diagnostico/v1';
import { VERSAO_CONTRATO_CONVERSA_V1 } from '@flesch/contracts/conversa/v1';
import { iniciarBackend } from './servidor/iniciar-backend';

export {
  composicaoBackendEstaPronta,
  criarComposicaoBackend,
} from './composicao/composicao-backend';
export type { ProvedorDiagnostico } from './dominio/diagnostico/provedor-diagnostico';
export type { ResultadoInternoProvedorDiagnostico } from './dominio/diagnostico/resultado-interno-provedor-diagnostico';
export type { AutenticadorRequisicao } from './http/autenticacao/autenticador-requisicao';
export { criarServidorHttp } from './http/criar-servidor-http';
export { carregarConfiguracaoAmbiente } from './configuracao/configuracao-ambiente';
export { criarComposicaoImplantavel } from './composicao/criar-composicao-implantavel';
export { iniciarBackend } from './servidor/iniciar-backend';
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
  etapa: 'C',
  contratoDiagnostico: VERSAO_CONTRATO_DIAGNOSTICO_V1,
  contratoConversa: VERSAO_CONTRATO_CONVERSA_V1,
  adaptadorHttp: 'node:http',
  provedorOpenAI: 'composicao_implantavel_fail_closed',
  chamadaExternaNoSmokeTest: false,
  ferramentasConversacionais: false,
};

if (process.argv[2] === 'serve') {
  try {
    const backend = await iniciarBackend();
    let finalizando = false;
    const finalizar = async () => {
      if (finalizando) return;
      finalizando = true;
      await backend.desligar();
    };
    process.once('SIGTERM', () => void finalizar());
    process.once('SIGINT', () => void finalizar());
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : 'falha desconhecida';
    process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), nivel: 'error', evento: 'startup_recusado', mensagem })}\n`);
    process.exitCode = 1;
  }
} else {
  process.stdout.write(`${JSON.stringify(resumoFundacao)}\n`);
}
