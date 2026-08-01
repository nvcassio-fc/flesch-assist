import type { SolicitacaoDiagnosticoV1 } from '@flesch/contracts/diagnostico/v1';

import type {
  ContextoProvedorDiagnostico,
  ProvedorDiagnostico,
} from '../../dominio/diagnostico/provedor-diagnostico';
import type { ResultadoInternoProvedorDiagnostico } from '../../dominio/diagnostico/resultado-interno-provedor-diagnostico';

const RESULTADO_PADRAO: ResultadoInternoProvedorDiagnostico = {
  tipo: 'resultado',
  conteudo: {
    estado: 'triagem',
    resumo: 'A análise de infraestrutura foi concluída.',
    sintomas: [],
    hipoteses: [
      {
        titulo: 'Hipótese de validação',
        explicacao:
          'Resultado determinístico usado somente para validar o backend.',
        nivelConfianca: 'baixo',
      },
    ],
    perguntasComplementares: [],
    verificacoesSeguras: [],
    alertas: [],
    textoFalado: 'A análise de infraestrutura foi concluída.',
  },
  metadados: {
    duracaoMs: 0,
    tentativa: 1,
  },
};

export class ProvedorDiagnosticoFalso
  implements ProvedorDiagnostico
{
  constructor(
    private readonly resultado = RESULTADO_PADRAO,
  ) {}

  async analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    contexto: ContextoProvedorDiagnostico,
  ): Promise<ResultadoInternoProvedorDiagnostico> {
    void solicitacao;
    if (contexto.sinal.aborted) {
      throw new DOMException('Operação cancelada.', 'AbortError');
    }
    return this.resultado;
  }
}
