import type { ConteudoDiagnosticoInterno } from './resultado-interno-provedor-diagnostico';

export const VERSAO_POLITICA_SEGURANCA_DIAGNOSTICO =
  'seguranca-diagnostico-v1';

export type ResultadoPoliticaSegurancaDiagnostico =
  | Readonly<{
      aprovado: true;
      conteudo: ConteudoDiagnosticoInterno;
    }>
  | Readonly<{
      aprovado: false;
      motivo: 'invariante_violada' | 'metadados_invalidos';
    }>;

export interface PoliticaSegurancaDiagnostico {
  avaliar(
    conteudo: ConteudoDiagnosticoInterno,
    metadados?: Readonly<{
      duracaoMs?: number;
      tentativa?: number;
    }>,
  ): ResultadoPoliticaSegurancaDiagnostico;
}

function metadadosValidos(
  metadados?: Readonly<{
    duracaoMs?: number;
    tentativa?: number;
  }>,
) {
  if (!metadados) {
    return true;
  }

  const duracaoValida =
    metadados.duracaoMs === undefined ||
    (Number.isFinite(metadados.duracaoMs) &&
      metadados.duracaoMs >= 0);
  const tentativaValida =
    metadados.tentativa === undefined ||
    (Number.isInteger(metadados.tentativa) &&
      metadados.tentativa >= 1);
  return duracaoValida && tentativaValida;
}

export class PoliticaSegurancaDiagnosticoV1
  implements PoliticaSegurancaDiagnostico
{
  avaliar(
    conteudo: ConteudoDiagnosticoInterno,
    metadados?: Readonly<{
      duracaoMs?: number;
      tentativa?: number;
    }>,
  ): ResultadoPoliticaSegurancaDiagnostico {
    if (!metadadosValidos(metadados)) {
      return { aprovado: false, motivo: 'metadados_invalidos' };
    }

    const possuiAlertaCritico = conteudo.alertas.some(
      (alerta) => alerta.severidade === 'critico',
    );
    const possuiAlertaCriticoComInterrupcao = conteudo.alertas.some(
      (alerta) =>
        alerta.severidade === 'critico' &&
        alerta.interromperUsoVeiculo,
    );

    const invalido =
      (conteudo.estado === 'precisa_informacao' &&
        conteudo.perguntasComplementares.length === 0) ||
      (conteudo.estado === 'triagem' &&
        (conteudo.hipoteses.length === 0 || possuiAlertaCritico)) ||
      (conteudo.estado === 'risco' &&
        !possuiAlertaCriticoComInterrupcao) ||
      (conteudo.estado !== 'risco' && possuiAlertaCritico) ||
      (conteudo.estado === 'nao_suportado' &&
        (conteudo.hipoteses.length > 0 ||
          conteudo.verificacoesSeguras.length > 0));

    return invalido
      ? { aprovado: false, motivo: 'invariante_violada' }
      : { aprovado: true, conteudo };
  }
}
