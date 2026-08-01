import type {
  SolicitacaoDiagnosticoV1,
} from '@flesch/contracts/diagnostico/v1';

import type { ResultadoInternoProvedorDiagnostico } from '../../src/dominio/diagnostico/resultado-interno-provedor-diagnostico';

export const solicitacaoValida: SolicitacaoDiagnosticoV1 = {
  versao: '1.0',
  sessaoId: 'sessao-teste',
  execucaoId: 'execucao-teste',
  pergunta: 'O veículo não está funcionando corretamente.',
  contexto: {
    idioma: 'pt-BR',
    agora: '2026-08-01T12:00:00-03:00',
    origem: 'texto',
  },
};

export const resultadoInternoValido: ResultadoInternoProvedorDiagnostico = {
  tipo: 'resultado',
  conteudo: {
    estado: 'triagem',
    resumo: 'Há sinais que precisam de verificação.',
    sintomas: ['Falha relatada pelo usuário'],
    hipoteses: [
      {
        titulo: 'Hipótese inicial',
        explicacao: 'Uma avaliação técnica pode confirmar a causa.',
        nivelConfianca: 'baixo',
      },
    ],
    perguntasComplementares: [],
    verificacoesSeguras: [
      {
        titulo: 'Inspeção visual',
        instrucoes: ['Verifique se existem avisos no painel.'],
        requerProfissional: false,
      },
    ],
    alertas: [],
    textoFalado: 'Mostrei uma triagem inicial na tela.',
  },
  metadados: {
    duracaoMs: 125,
    tentativa: 2,
  },
};
