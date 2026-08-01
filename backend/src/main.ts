import {
  validarSolicitacaoDiagnosticoV1,
  VERSAO_CONTRATO_DIAGNOSTICO_V1,
} from '@flesch/contracts/diagnostico/v1';

const resumoFundacao = {
  etapa: '3.1.3A',
  contratoDiagnostico: VERSAO_CONTRATO_DIAGNOSTICO_V1,
  validadorCanonicoDisponivel:
    typeof validarSolicitacaoDiagnosticoV1 === 'function',
};

process.stdout.write(`${JSON.stringify(resumoFundacao)}\n`);
