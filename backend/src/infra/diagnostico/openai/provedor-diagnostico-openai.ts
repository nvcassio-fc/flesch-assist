import {
  type SolicitacaoDiagnosticoV1,
  validarResultadoDiagnosticoV1,
  VERSAO_CONTRATO_DIAGNOSTICO_V1,
} from '@flesch/contracts/diagnostico/v1';
import { performance } from 'node:perf_hooks';
import type { Response } from 'openai/resources/responses/responses';

import type {
  ContextoProvedorDiagnostico,
  ProvedorDiagnostico,
} from '../../../dominio/diagnostico/provedor-diagnostico';
import type {
  ConteudoDiagnosticoInterno,
  ResultadoInternoProvedorDiagnostico,
} from '../../../dominio/diagnostico/resultado-interno-provedor-diagnostico';
import {
  ClienteRespostasOpenAIOficial,
  type ClienteRespostasOpenAI,
} from './cliente-respostas-openai';
import {
  criarConfiguracaoProvedorDiagnosticoOpenAI,
  type ConfiguracaoProvedorDiagnosticoOpenAI,
  type OpcoesProvedorDiagnosticoOpenAI,
} from './configuracao-provedor-openai';
import {
  erroOpenAIFoiInterrupcao,
  mapearErroOpenAI,
} from './mapear-erro-openai';
import {
  criarEntradaDiagnosticoOpenAI,
  PROMPT_DIAGNOSTICO_OPENAI_V1,
} from './prompt-diagnostico-v1';
import { criarSafetyIdentifier } from './safety-identifier';
import { FORMATO_RESPOSTA_DIAGNOSTICO_OPENAI_V1 } from './schema-diagnostico-v1';

export type DependenciasProvedorDiagnosticoOpenAI = Readonly<{
  cliente?: ClienteRespostasOpenAI;
  agoraMonotonicoMs?: () => number;
}>;

type ConfiguracaoExecucaoProvedorOpenAI = Omit<
  ConfiguracaoProvedorDiagnosticoOpenAI,
  'apiKey'
>;

function criarMetadadosInternos(
  inicioMs: number,
  agoraMonotonicoMs: () => number,
  resposta?: Response,
) {
  const uso = resposta?.usage;
  return {
    duracaoMs: Math.max(0, agoraMonotonicoMs() - inicioMs),
    tentativa: 1,
    ...(uso ? { tokensEntrada: uso.input_tokens, tokensSaida: uso.output_tokens, tokensTotal: uso.total_tokens } : {}),
  } as const;
}

function respostaInvalida(
  inicioMs: number,
  agoraMonotonicoMs: () => number,
): ResultadoInternoProvedorDiagnostico {
  return {
    tipo: 'falha',
    falha: 'resposta_invalida',
    recuperavel: true,
    metadados: criarMetadadosInternos(
      inicioMs,
      agoraMonotonicoMs,
    ),
  };
}

function extrairConteudo(
  resposta: Response,
): ConteudoDiagnosticoInterno | undefined {
  if (
    resposta.status !== 'completed' ||
    resposta.output_text.trim().length === 0
  ) {
    return undefined;
  }

  let valor: unknown;
  try {
    valor = JSON.parse(resposta.output_text);
  } catch {
    return undefined;
  }

  if (
    typeof valor !== 'object' ||
    valor === null ||
    Array.isArray(valor) ||
    'versao' in valor ||
    'metadados' in valor
  ) {
    return undefined;
  }

  const validacao = validarResultadoDiagnosticoV1({
    ...valor,
    versao: VERSAO_CONTRATO_DIAGNOSTICO_V1,
  });
  if (!validacao.valido) {
    return undefined;
  }

  const resultado = validacao.valor;
  return {
    estado: resultado.estado,
    resumo: resultado.resumo,
    sintomas: resultado.sintomas,
    hipoteses: resultado.hipoteses,
    perguntasComplementares: resultado.perguntasComplementares,
    verificacoesSeguras: resultado.verificacoesSeguras,
    alertas: resultado.alertas,
    textoFalado: resultado.textoFalado,
  };
}

export class ProvedorDiagnosticoOpenAI
  implements ProvedorDiagnostico
{
  constructor(
    private readonly configuracao: ConfiguracaoExecucaoProvedorOpenAI,
    private readonly cliente: ClienteRespostasOpenAI,
    private readonly agoraMonotonicoMs = () => performance.now(),
  ) {}

  async analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    contexto: ContextoProvedorDiagnostico,
  ): Promise<ResultadoInternoProvedorDiagnostico> {
    if (contexto.sinal.aborted) {
      throw new DOMException('Operação cancelada.', 'AbortError');
    }

    const inicioMs = this.agoraMonotonicoMs();
    try {
      const resposta = await this.cliente.criar(
        {
          model: this.configuracao.modelo,
          instructions: PROMPT_DIAGNOSTICO_OPENAI_V1,
          input: criarEntradaDiagnosticoOpenAI(solicitacao),
          max_output_tokens: this.configuracao.maxOutputTokens,
          reasoning: {
            effort: this.configuracao.esforcoRaciocinio,
          },
          safety_identifier: criarSafetyIdentifier(
            solicitacao.sessaoId,
            this.configuracao.segredoSafetyIdentifier,
          ),
          store: false,
          stream: false,
          text: {
            format: FORMATO_RESPOSTA_DIAGNOSTICO_OPENAI_V1,
          },
        },
        contexto.sinal,
      );
      const conteudo = extrairConteudo(resposta);
      if (!conteudo) {
        return respostaInvalida(
          inicioMs,
          this.agoraMonotonicoMs,
        );
      }

      return {
        tipo: 'resultado',
        conteudo,
        metadados: criarMetadadosInternos(
          inicioMs,
          this.agoraMonotonicoMs,
          resposta,
        ),
      };
    } catch (erro) {
      if (erroOpenAIFoiInterrupcao(erro, contexto.sinal)) {
        throw new DOMException('Operação cancelada.', 'AbortError');
      }
      const falha = mapearErroOpenAI(erro);
      return {
        tipo: 'falha',
        ...falha,
        metadados: criarMetadadosInternos(
          inicioMs,
          this.agoraMonotonicoMs,
        ),
      };
    }
  }
}

export function criarProvedorDiagnosticoOpenAI(
  opcoes: OpcoesProvedorDiagnosticoOpenAI,
  dependencias: DependenciasProvedorDiagnosticoOpenAI = {},
) {
  const configuracao =
    criarConfiguracaoProvedorDiagnosticoOpenAI(opcoes);
  const cliente =
    dependencias.cliente ??
    new ClienteRespostasOpenAIOficial(configuracao.apiKey);
  const {
    segredoSafetyIdentifier,
    modelo,
    maxOutputTokens,
    esforcoRaciocinio,
  } = configuracao;
  return new ProvedorDiagnosticoOpenAI(
    {
      segredoSafetyIdentifier,
      modelo,
      maxOutputTokens,
      esforcoRaciocinio,
    },
    cliente,
    dependencias.agoraMonotonicoMs,
  );
}
