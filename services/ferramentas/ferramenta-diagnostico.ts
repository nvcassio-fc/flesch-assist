import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from '../../contracts/diagnostico/v1';
import type { PortaDiagnostico } from '../../types/diagnostico/porta-diagnostico';
import type { Ferramenta } from '../../types/ferramentas/ferramenta';
import { adaptarRespostaDiagnostico } from '../adaptadores/adaptador-diagnostico';

type ArgumentosDiagnostico = Readonly<Record<string, unknown>>;

export function criarFerramentaDiagnostico(
  portaDiagnostico: PortaDiagnostico,
): Ferramenta<ArgumentosDiagnostico> {
  return {
    metadados: Object.freeze({
      id: 'diagnostico',
      nome: 'Diagnóstico',
      descricao: 'Realiza triagem inicial de sintomas automotivos.',
      categoria: 'automotivo',
      prioridade: 90,
      confirmacao: 'nunca',
      funcionaOffline: false,
      dependeDeBackend: true,
      usaIA: true,
    }),
    async executar(chamada, contexto) {
      if (chamada.acao !== 'analisar') {
        throw new Error(
          `Ação de diagnóstico não suportada: ${chamada.acao}.`,
        );
      }
      const resposta = await portaDiagnostico.analisar(
        {
          versao: VERSAO_CONTRATO_DIAGNOSTICO_V1,
          sessaoId: contexto.sessaoId,
          execucaoId: contexto.execucaoId,
          pergunta: contexto.textoOriginal,
          contexto: {
            idioma: contexto.idioma,
            agora: contexto.agora,
            origem: contexto.origem,
          },
        },
        { sinal: contexto.sinal },
      );
      return adaptarRespostaDiagnostico(resposta);
    },
  };
}
