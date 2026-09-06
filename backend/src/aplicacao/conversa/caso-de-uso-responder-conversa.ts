import {
  VERSAO_CONTRATO_CONVERSA_V1,
  type RespostaConversaV1,
  type SolicitacaoConversaV1,
} from '@flesch/contracts/conversa/v1';
import { createHmac } from 'node:crypto';

import { ErroInterrupcaoDiagnostico, executarComDeadline } from '../diagnostico/controle-deadline';
import type { OrquestradorConversacional, MensagemContextoConversacional } from '../../dominio/conversa/orquestrador-conversacional';
import type { RepositorioConversas } from '../../dominio/conversa/repositorio-conversas';

export class ErroExecucaoConversaCancelada extends Error {}

export type ExecutorConversa = Pick<CasoDeUsoResponderConversa, 'executar'>;

export class CasoDeUsoResponderConversa {
  constructor(
    private readonly orquestrador: OrquestradorConversacional,
    private readonly repositorio: RepositorioConversas,
    private readonly opcoes: Readonly<{
      deadlineMs: number;
      maxMensagensHistorico: number;
      maxTokensEntrada: number;
      segredoChaveRepositorio: string;
    }>,
  ) {}

  async executar(solicitacao: SolicitacaoConversaV1, contexto: Readonly<{ clienteId: string; idCorrelacao: string; sinal?: AbortSignal }>): Promise<RespostaConversaV1> {
    const usuario = { papel: 'usuario', texto: solicitacao.mensagem } as const;
    if (estimarTokens(usuario.texto) > this.opcoes.maxTokensEntrada) {
      return erro('HISTORICO_EXCEDIDO', 'A mensagem excede o limite de contexto permitido.', false, contexto.idCorrelacao);
    }
    const chave = createHmac('sha256', this.opcoes.segredoChaveRepositorio)
      .update(`${contexto.clienteId}\u0000${solicitacao.conversaId}`)
      .digest('hex');
    const conversa = this.repositorio.obter(chave);
    const mensagens = limitarHistorico([...conversa.mensagens, usuario], this.opcoes.maxMensagensHistorico, this.opcoes.maxTokensEntrada);
    try {
      const resultado = await executarComDeadline(
        (sinal) => this.orquestrador.responder({ mensagens, clienteId: contexto.clienteId, sinal }),
        this.opcoes.deadlineMs,
        contexto.sinal,
      );
      if (contexto.sinal?.aborted) throw new ErroExecucaoConversaCancelada();
      const texto = resultado.texto.trim();
      if (!texto || texto.length > 16_000) {
        return erro('SERVICO_INDISPONIVEL', 'O orquestrador retornou uma resposta invalida.', true, contexto.idCorrelacao);
      }
      const assistente = { papel: 'assistente', texto } as const;
      if (!this.repositorio.salvarTurno(chave, conversa.revisao, usuario, assistente)) {
        return erro('CONFLITO_CONVERSA', 'A conversa recebeu outro turno simultaneamente.', true, contexto.idCorrelacao);
      }
      return {
        sucesso: true,
        versao: VERSAO_CONTRATO_CONVERSA_V1,
        conversaId: solicitacao.conversaId,
        turnoId: solicitacao.turnoId,
        mensagem: { id: `assistente-${solicitacao.turnoId}`, papel: 'assistente', texto, criadaEm: new Date().toISOString() },
        metadados: { idCorrelacao: contexto.idCorrelacao },
      };
    } catch (falha) {
      if (falha instanceof ErroInterrupcaoDiagnostico) {
        if (falha.causa === 'cancelamento') throw new ErroExecucaoConversaCancelada();
        return erro('TEMPO_LIMITE', 'O tempo limite da conversa foi atingido.', true, contexto.idCorrelacao);
      }
      registrarFalhaOrquestradorConversa(falha, contexto.idCorrelacao);
      return erro('SERVICO_INDISPONIVEL', 'O servico conversacional nao esta disponivel agora.', true, contexto.idCorrelacao);
    }
  }
}

type CampoFalhaSeguro = string | number;

function registrarFalhaOrquestradorConversa(falha: unknown, idCorrelacao: string) {
  try {
    const nomeExcecao = lerCampoFalha(falha, ['name']);
    const mensagem = typeof falha === 'string' ? sanitizarTextoFalha(falha) : lerCampoFalha(falha, ['message']);
    const statusHttp = lerCampoFalha(falha, ['status', 'statusCode']);
    const code = lerCampoFalha(falha, ['code']);
    const type = lerCampoFalha(falha, ['type']);
    const requestId = lerCampoFalha(falha, ['request_id', 'requestId']);
    const registro = {
      timestamp: new Date().toISOString(),
      nivel: 'error',
      evento: 'falha_orquestrador_conversa',
      servico: 'flesch-assist-backend',
      idCorrelacao,
      ...(nomeExcecao === undefined ? {} : { nomeExcecao }),
      ...(mensagem === undefined ? {} : { mensagem }),
      ...(statusHttp === undefined ? {} : { statusHttp }),
      ...(code === undefined ? {} : { code }),
      ...(type === undefined ? {} : { type }),
      ...(requestId === undefined ? {} : { requestId }),
    };
    process.stderr.write(`${JSON.stringify(registro)}\n`);
  } catch {
    return;
  }
}

function lerCampoFalha(falha: unknown, nomes: readonly string[]): CampoFalhaSeguro | undefined {
  if (falha === null || (typeof falha !== 'object' && typeof falha !== 'function')) return undefined;
  for (const nome of nomes) {
    try {
      const valor = (falha as Record<string, unknown>)[nome];
      if (typeof valor === 'string') return sanitizarTextoFalha(valor);
      if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function sanitizarTextoFalha(texto: string) {
  return texto
    .replace(/(API key provided:\s*)[^\r\n]*/gi, '$1[MASCARADO]')
    .replace(/(Bearer\s+)[^\r\n]*/gi, '$1[MASCARADO]')
    .replace(/\bsk-[A-Za-z0-9_-]+/gi, '[MASCARADO]');
}

function estimarTokens(texto: string) { return Math.ceil(texto.length / 4); }

function limitarHistorico(mensagens: readonly MensagemContextoConversacional[], maxMensagens: number, maxTokens: number) {
  const resultado = mensagens.slice(-maxMensagens);
  while (resultado.length > 1 && resultado.reduce((total, item) => total + estimarTokens(item.texto), 0) > maxTokens) resultado.shift();
  return resultado;
}

function erro(codigo: 'HISTORICO_EXCEDIDO' | 'SERVICO_INDISPONIVEL' | 'TEMPO_LIMITE' | 'CONFLITO_CONVERSA', mensagem: string, podeTentarNovamente: boolean, idCorrelacao: string): RespostaConversaV1 {
  return { sucesso: false, versao: VERSAO_CONTRATO_CONVERSA_V1, erro: { codigo, mensagem, podeTentarNovamente, idCorrelacao } };
}
