import type {
  RespostaPortaDiagnosticoV1,
  SolicitacaoDiagnosticoV1,
} from '@flesch/contracts/diagnostico/v1';
import {
  validarRespostaPortaDiagnosticoV1,
  VERSAO_CONTRATO_DIAGNOSTICO_V1,
} from '@flesch/contracts/diagnostico/v1';
import { performance } from 'node:perf_hooks';

import type { PoliticaSegurancaDiagnostico } from '../../dominio/diagnostico/politica-seguranca-diagnostico';
import { VERSAO_POLITICA_SEGURANCA_DIAGNOSTICO } from '../../dominio/diagnostico/politica-seguranca-diagnostico';
import type { ProvedorDiagnostico } from '../../dominio/diagnostico/provedor-diagnostico';
import type { FalhaInternaProvedorDiagnostico } from '../../dominio/diagnostico/resultado-interno-provedor-diagnostico';
import {
  ErroInterrupcaoDiagnostico,
  executarComDeadline,
} from './controle-deadline';
import { criarRespostaErroDiagnostico } from './respostas-diagnostico';

export const DEADLINE_DIAGNOSTICO_PADRAO_MS = 40_000;

export class ErroExecucaoDiagnosticoCancelada extends Error {
  constructor() {
    super('A execução do diagnóstico foi cancelada.');
    this.name = 'ErroExecucaoDiagnosticoCancelada';
  }
}

export type RelogioDiagnostico = Readonly<{
  agoraIso(): string;
  agoraMonotonicoMs(): number;
}>;

export interface AnalisadorDiagnostico {
  executar(
    solicitacao: SolicitacaoDiagnosticoV1,
    contexto: Readonly<{
      idCorrelacao: string;
      sinal?: AbortSignal;
    }>,
  ): Promise<RespostaPortaDiagnosticoV1>;
}

const relogioPadrao: RelogioDiagnostico = {
  agoraIso: () => new Date().toISOString(),
  agoraMonotonicoMs: () => performance.now(),
};

function mapearFalhaInterna(
  falha: FalhaInternaProvedorDiagnostico,
) {
  switch (falha) {
    case 'servico_indisponivel':
      return {
        codigo: 'SERVICO_INDISPONIVEL' as const,
        mensagem: 'O serviço de diagnóstico não está disponível agora.',
      };
    case 'limite_atingido':
      return {
        codigo: 'LIMITE_ATINGIDO' as const,
        mensagem: 'O limite temporário do serviço foi atingido.',
      };
    case 'resposta_invalida':
      return {
        codigo: 'RESPOSTA_INVALIDA' as const,
        mensagem: 'O serviço produziu uma resposta incompatível.',
      };
    case 'erro_interno':
      return {
        codigo: 'ERRO_INTERNO' as const,
        mensagem: 'Ocorreu uma falha interna no diagnóstico.',
      };
  }
}

export class CasoDeUsoAnalisarDiagnostico
  implements AnalisadorDiagnostico
{
  constructor(
    private readonly provedor: ProvedorDiagnostico,
    private readonly politicaSeguranca: PoliticaSegurancaDiagnostico,
    private readonly deadlineMs = DEADLINE_DIAGNOSTICO_PADRAO_MS,
    private readonly relogio: RelogioDiagnostico = relogioPadrao,
  ) {
    if (!Number.isInteger(deadlineMs) || deadlineMs <= 0) {
      throw new Error('deadlineMs deve ser um inteiro positivo.');
    }
  }

  async executar(
    solicitacao: SolicitacaoDiagnosticoV1,
    contexto: Readonly<{
      idCorrelacao: string;
      sinal?: AbortSignal;
    }>,
  ): Promise<RespostaPortaDiagnosticoV1> {
    const inicio = this.relogio.agoraMonotonicoMs();
    try {
      const resultadoInterno = await executarComDeadline(
        (sinal) =>
          this.provedor.analisar(solicitacao, {
            idCorrelacao: contexto.idCorrelacao,
            sinal,
          }),
        this.deadlineMs,
        contexto.sinal,
      );

      if (resultadoInterno.tipo === 'falha') {
        const erro = mapearFalhaInterna(resultadoInterno.falha);
        return criarRespostaErroDiagnostico(
          erro.codigo,
          erro.mensagem,
          resultadoInterno.recuperavel,
          contexto.idCorrelacao,
        );
      }

      const avaliacao = this.politicaSeguranca.avaliar(
        resultadoInterno.conteudo,
        resultadoInterno.metadados,
      );
      if (!avaliacao.aprovado) {
        return criarRespostaErroDiagnostico(
          'RESPOSTA_INVALIDA',
          'O serviço produziu uma resposta incompatível.',
          true,
          contexto.idCorrelacao,
        );
      }

      const resposta: RespostaPortaDiagnosticoV1 = {
        sucesso: true,
        resultado: {
          versao: VERSAO_CONTRATO_DIAGNOSTICO_V1,
          ...avaliacao.conteudo,
          metadados: {
            idCorrelacao: contexto.idCorrelacao,
            geradoEm: this.relogio.agoraIso(),
            duracaoMs: Math.max(
              0,
              this.relogio.agoraMonotonicoMs() - inicio,
            ),
            versaoPoliticaSeguranca:
              VERSAO_POLITICA_SEGURANCA_DIAGNOSTICO,
          },
        },
      };
      const validacao = validarRespostaPortaDiagnosticoV1(resposta);
      return validacao.valido
        ? validacao.valor
        : criarRespostaErroDiagnostico(
            'RESPOSTA_INVALIDA',
            'O serviço produziu uma resposta incompatível.',
            true,
            contexto.idCorrelacao,
          );
    } catch (erro) {
      if (erro instanceof ErroInterrupcaoDiagnostico) {
        if (erro.causa === 'cancelamento') {
          throw new ErroExecucaoDiagnosticoCancelada();
        }
        return criarRespostaErroDiagnostico(
          'TEMPO_LIMITE',
          'A análise demorou mais do que o esperado.',
          true,
          contexto.idCorrelacao,
        );
      }
      return criarRespostaErroDiagnostico(
        'ERRO_INTERNO',
        'Ocorreu uma falha interna no diagnóstico.',
        false,
        contexto.idCorrelacao,
      );
    }
  }
}
