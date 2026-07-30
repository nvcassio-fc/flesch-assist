import type {
  CodigoErroDiagnosticoV1,
  RespostaPortaDiagnosticoV1,
} from '../../../contracts/diagnostico/v1';

export function criarErroPortaDiagnostico(
  codigo: CodigoErroDiagnosticoV1,
  mensagem: string,
  podeTentarNovamente: boolean,
  idCorrelacao?: string,
): RespostaPortaDiagnosticoV1 {
  return {
    sucesso: false,
    erro: {
      versao: '1.0',
      codigo,
      mensagem,
      podeTentarNovamente,
      ...(idCorrelacao ? { idCorrelacao } : {}),
    },
  };
}

export function mapearStatusHttpParaErro(
  status: number,
  idCorrelacao?: string,
): RespostaPortaDiagnosticoV1 {
  if (status === 400 || status === 413 || status === 422) {
    return criarErroPortaDiagnostico(
      'REQUISICAO_INVALIDA',
      'A solicitação de diagnóstico não foi aceita.',
      false,
      idCorrelacao,
    );
  }
  if (status === 408 || status === 504) {
    return criarErroPortaDiagnostico(
      'TEMPO_LIMITE',
      'O serviço de diagnóstico demorou mais do que o esperado.',
      true,
      idCorrelacao,
    );
  }
  if (status === 429) {
    return criarErroPortaDiagnostico(
      'LIMITE_ATINGIDO',
      'O limite temporário do serviço de diagnóstico foi atingido.',
      false,
      idCorrelacao,
    );
  }
  if (status === 401 || status === 403) {
    return criarErroPortaDiagnostico(
      'SERVICO_INDISPONIVEL',
      'Não foi possível autenticar o aplicativo com o serviço.',
      false,
      idCorrelacao,
    );
  }
  return criarErroPortaDiagnostico(
    'SERVICO_INDISPONIVEL',
    'O serviço de diagnóstico não está disponível agora.',
    status >= 500,
    idCorrelacao,
  );
}
