import type {
  CodigoErroDiagnosticoV1,
  RespostaPortaDiagnosticoV1,
} from '@flesch/contracts/diagnostico/v1';
import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from '@flesch/contracts/diagnostico/v1';

export function criarRespostaErroDiagnostico(
  codigo: CodigoErroDiagnosticoV1,
  mensagem: string,
  podeTentarNovamente: boolean,
  idCorrelacao: string,
): RespostaPortaDiagnosticoV1 {
  return {
    sucesso: false,
    erro: {
      versao: VERSAO_CONTRATO_DIAGNOSTICO_V1,
      codigo,
      mensagem,
      podeTentarNovamente,
      idCorrelacao,
    },
  };
}
