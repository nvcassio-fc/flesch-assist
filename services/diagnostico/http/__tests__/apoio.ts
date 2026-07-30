import type {
  RespostaPortaDiagnosticoV1,
  ResultadoDiagnosticoV1,
  SolicitacaoDiagnosticoV1,
} from '../../../../contracts/diagnostico/v1';

export function criarSolicitacaoTeste(
  alteracoes: Partial<SolicitacaoDiagnosticoV1> = {},
): SolicitacaoDiagnosticoV1 {
  return {
    versao: '1.0',
    sessaoId: 'sessao-teste',
    execucaoId: 'execucao-teste',
    pergunta: 'O motor está falhando durante a aceleração.',
    contexto: {
      idioma: 'pt-BR',
      agora: '2026-07-30T14:00:00-03:00',
      origem: 'texto',
    },
    ...alteracoes,
  };
}

export function criarResultadoTeste(
  alteracoes: Partial<ResultadoDiagnosticoV1> = {},
): ResultadoDiagnosticoV1 {
  return {
    versao: '1.0',
    estado: 'triagem',
    resumo: 'Existem causas possíveis que precisam ser verificadas.',
    sintomas: ['Falha durante a aceleração'],
    hipoteses: [
      {
        titulo: 'Falha de ignição',
        explicacao: 'Pode haver uma falha intermitente na ignição.',
        nivelConfianca: 'medio',
      },
    ],
    perguntasComplementares: [],
    verificacoesSeguras: [],
    alertas: [],
    textoFalado: 'Há algumas possibilidades. Mostrei os detalhes na tela.',
    ...alteracoes,
  };
}

export function criarRespostaSucessoTeste(): RespostaPortaDiagnosticoV1 {
  return {
    sucesso: true,
    resultado: criarResultadoTeste(),
  };
}

export function respostaJson(
  corpo: unknown,
  status = 200,
  headers?: HeadersInit,
): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}
