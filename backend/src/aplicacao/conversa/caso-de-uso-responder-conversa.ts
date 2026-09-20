import {
  FERRAMENTAS_CONVERSACIONAIS_V1,
  NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1,
  ehFerramentaObdV1,
  validarArgumentosFerramentaObdV1,
  VERSAO_CONTRATO_CONVERSA_V1,
  type ChamadaFerramentaConversaV1,
  type DefinicaoFerramentaConversaV1,
  type RespostaConversaV1,
  type ResultadoFerramentaConversaV1,
  type SolicitacaoConversaV1,
} from '@flesch/contracts/conversa/v1';
import { createHmac } from 'node:crypto';

import type {
  MensagemContextoConversacional,
  OrquestradorConversacional,
  RespostaFinalOrquestracaoConversacional,
} from '../../dominio/conversa/orquestrador-conversacional';
import type { RepositorioConversas } from '../../dominio/conversa/repositorio-conversas';
import {
  ErroInterrupcaoDiagnostico,
  executarComDeadline,
} from '../diagnostico/controle-deadline';

export class ErroExecucaoConversaCancelada extends Error {}

export type ExecutorConversa = Pick<CasoDeUsoResponderConversa, 'executar'>;

type TurnoPendente = {
  revisao: number;
  usuario: MensagemContextoConversacional;
  chamada: ChamadaFerramentaConversaV1;
  concluir(
    resultado: ResultadoFerramentaConversaV1,
    sinal: AbortSignal,
  ): Promise<RespostaFinalOrquestracaoConversacional>;
  emExecucao: boolean;
};

const nomesExecutaveisApp = new Set<string>(NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1);
const definicoesPorNome = new Map(
  FERRAMENTAS_CONVERSACIONAIS_V1.map((definicao) => [
    definicao.nome,
    definicao,
  ]),
);

export class CasoDeUsoResponderConversa {
  private readonly turnosPendentes = new Map<string, TurnoPendente>();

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

  async executar(
    solicitacao: SolicitacaoConversaV1,
    contexto: Readonly<{
      clienteId: string;
      idCorrelacao: string;
      sinal?: AbortSignal;
    }>,
  ): Promise<RespostaConversaV1> {
    const usuario = {
      papel: 'usuario',
      texto: solicitacao.mensagem,
    } as const;
    if (estimarTokens(usuario.texto) > this.opcoes.maxTokensEntrada) {
      return erro(
        'HISTORICO_EXCEDIDO',
        'A mensagem excede o limite de contexto permitido.',
        false,
        contexto.idCorrelacao,
      );
    }

    const chave = createHmac('sha256', this.opcoes.segredoChaveRepositorio)
      .update(`${contexto.clienteId}\u0000${solicitacao.conversaId}`)
      .digest('hex');
    const chaveTurno = `${chave}:${solicitacao.turnoId}`;

    if (solicitacao.resultadoFerramenta) {
      return this.concluirTurnoComFerramenta(
        chave,
        chaveTurno,
        solicitacao,
        contexto,
      );
    }

    const pendente = this.turnosPendentes.get(chaveTurno);
    if (pendente) {
      if (pendente.usuario.texto !== solicitacao.mensagem) {
        return erro(
          'CONFLITO_CONVERSA',
          'O identificador do turno ja esta em uso.',
          true,
          contexto.idCorrelacao,
        );
      }
      return respostaChamada(
        solicitacao,
        pendente.chamada,
        contexto.idCorrelacao,
      );
    }

    const ferramentas = selecionarFerramentas(solicitacao.ferramentas);
    if (!ferramentas) {
      return erro(
        'REQUISICAO_INVALIDA',
        'A solicitacao contem uma ferramenta nao autorizada.',
        false,
        contexto.idCorrelacao,
      );
    }
    const conversa = this.repositorio.obter(chave);
    const mensagens = limitarHistorico(
      [...conversa.mensagens, usuario],
      this.opcoes.maxMensagensHistorico,
      this.opcoes.maxTokensEntrada,
    );

    try {
      const resultado = await executarComDeadline(
        (sinal) =>
          this.orquestrador.responder({
            mensagens,
            ferramentas,
            clienteId: contexto.clienteId,
            sinal,
          }),
        this.opcoes.deadlineMs,
        contexto.sinal,
      );
      if (contexto.sinal?.aborted) {
        throw new ErroExecucaoConversaCancelada();
      }

      if ('chamada' in resultado) {
        const autorizada = ferramentas.some(
          ({ nome }) => nome === resultado.chamada.nome,
        );
        if (!autorizada) {
          return erro(
            'SERVICO_INDISPONIVEL',
            'O orquestrador solicitou uma ferramenta nao autorizada.',
            true,
            contexto.idCorrelacao,
          );
        }
        if (ehFerramentaObdV1(resultado.chamada.nome)
          && !validarArgumentosFerramentaObdV1(resultado.chamada.nome, resultado.chamada.argumentos)) {
          return erro(
            'SERVICO_INDISPONIVEL',
            'O orquestrador solicitou argumentos de ferramenta invalidos.',
            true,
            contexto.idCorrelacao,
          );
        }
        this.turnosPendentes.set(chaveTurno, {
          revisao: conversa.revisao,
          usuario,
          chamada: resultado.chamada,
          concluir: resultado.concluir,
          emExecucao: false,
        });
        return respostaChamada(
          solicitacao,
          resultado.chamada,
          contexto.idCorrelacao,
        );
      }

      return this.finalizarTurno(
        chave,
        conversa.revisao,
        usuario,
        resultado,
        solicitacao,
        contexto.idCorrelacao,
      );
    } catch (falha) {
      return tratarFalha(falha, contexto);
    }
  }

  private async concluirTurnoComFerramenta(
    chave: string,
    chaveTurno: string,
    solicitacao: SolicitacaoConversaV1,
    contexto: Readonly<{
      clienteId: string;
      idCorrelacao: string;
      sinal?: AbortSignal;
    }>,
  ): Promise<RespostaConversaV1> {
    const pendente = this.turnosPendentes.get(chaveTurno);
    const resultado = solicitacao.resultadoFerramenta!;
    if (
      !pendente ||
      pendente.usuario.texto !== solicitacao.mensagem ||
      pendente.chamada.id !== resultado.chamadaId ||
      pendente.chamada.nome !== resultado.nome ||
      !nomesExecutaveisApp.has(resultado.nome)
    ) {
      return erro(
        'REQUISICAO_INVALIDA',
        'O resultado de ferramenta nao corresponde ao turno pendente.',
        false,
        contexto.idCorrelacao,
      );
    }
    if (pendente.emExecucao) {
      return erro(
        'CONFLITO_CONVERSA',
        'O resultado da ferramenta ja esta sendo processado.',
        true,
        contexto.idCorrelacao,
      );
    }

    pendente.emExecucao = true;
    try {
      const respostaFinal = await executarComDeadline(
        (sinal) => pendente.concluir(resultado, sinal),
        this.opcoes.deadlineMs,
        contexto.sinal,
      );
      if (contexto.sinal?.aborted) {
        throw new ErroExecucaoConversaCancelada();
      }
      return this.finalizarTurno(
        chave,
        pendente.revisao,
        pendente.usuario,
        respostaFinal,
        solicitacao,
        contexto.idCorrelacao,
      );
    } catch (falha) {
      return tratarFalha(falha, contexto);
    } finally {
      this.turnosPendentes.delete(chaveTurno);
    }
  }

  private finalizarTurno(
    chave: string,
    revisao: number,
    usuario: MensagemContextoConversacional,
    resultado: RespostaFinalOrquestracaoConversacional,
    solicitacao: SolicitacaoConversaV1,
    idCorrelacao: string,
  ): RespostaConversaV1 {
    const texto = resultado.texto.trim();
    if (!texto || texto.length > 16_000) {
      return erro(
        'SERVICO_INDISPONIVEL',
        'O orquestrador retornou uma resposta invalida.',
        true,
        idCorrelacao,
      );
    }
    const assistente = { papel: 'assistente', texto } as const;
    if (!this.repositorio.salvarTurno(chave, revisao, usuario, assistente)) {
      return erro(
        'CONFLITO_CONVERSA',
        'A conversa recebeu outro turno simultaneamente.',
        true,
        idCorrelacao,
      );
    }
    return {
      sucesso: true,
      tipo: 'resposta',
      versao: VERSAO_CONTRATO_CONVERSA_V1,
      conversaId: solicitacao.conversaId,
      turnoId: solicitacao.turnoId,
      mensagem: {
        id: `assistente-${solicitacao.turnoId}`,
        papel: 'assistente',
        texto,
        criadaEm: new Date().toISOString(),
      },
      metadados: { idCorrelacao },
    };
  }
}

function selecionarFerramentas(
  nomes: readonly string[] | undefined,
): readonly DefinicaoFerramentaConversaV1[] | undefined {
  if (!nomes) return Object.freeze([]);
  const definicoes: DefinicaoFerramentaConversaV1[] = [];
  for (const nome of nomes) {
    const definicao = definicoesPorNome.get(nome);
    if (!nomesExecutaveisApp.has(nome) || !definicao) return undefined;
    definicoes.push(definicao);
  }
  return Object.freeze(definicoes);
}

function respostaChamada(
  solicitacao: SolicitacaoConversaV1,
  chamada: ChamadaFerramentaConversaV1,
  idCorrelacao: string,
): RespostaConversaV1 {
  return {
    sucesso: true,
    tipo: 'chamar_ferramenta',
    versao: VERSAO_CONTRATO_CONVERSA_V1,
    conversaId: solicitacao.conversaId,
    turnoId: solicitacao.turnoId,
    chamada,
    metadados: { idCorrelacao },
  };
}

function tratarFalha(
  falha: unknown,
  contexto: Readonly<{ idCorrelacao: string; sinal?: AbortSignal }>,
): RespostaConversaV1 {
  if (falha instanceof ErroInterrupcaoDiagnostico) {
    if (falha.causa === 'cancelamento') {
      throw new ErroExecucaoConversaCancelada();
    }
    return erro(
      'TEMPO_LIMITE',
      'O tempo limite da conversa foi atingido.',
      true,
      contexto.idCorrelacao,
    );
  }
  if (falha instanceof ErroExecucaoConversaCancelada) throw falha;
  registrarFalhaOrquestradorConversa(falha, contexto.idCorrelacao);
  return erro(
    'SERVICO_INDISPONIVEL',
    'O servico conversacional nao esta disponivel agora.',
    true,
    contexto.idCorrelacao,
  );
}

type CampoFalhaSeguro = string | number;

function registrarFalhaOrquestradorConversa(falha: unknown, idCorrelacao: string) {
  try {
    const nomeExcecao = lerCampoFalha(falha, ['name']);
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
      // O SDK pode incluir o corpo sensivel da resposta em Error.message.
      mensagem: 'Falha do orquestrador conversacional. Detalhes omitidos.',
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

function estimarTokens(texto: string) {
  return Math.ceil(texto.length / 4);
}

function limitarHistorico(
  mensagens: readonly MensagemContextoConversacional[],
  maxMensagens: number,
  maxTokens: number,
) {
  const resultado = mensagens.slice(-maxMensagens);
  while (
    resultado.length > 1 &&
    resultado.reduce((total, item) => total + estimarTokens(item.texto), 0) >
      maxTokens
  ) {
    resultado.shift();
  }
  return resultado;
}

function erro(
  codigo:
    | 'REQUISICAO_INVALIDA'
    | 'HISTORICO_EXCEDIDO'
    | 'SERVICO_INDISPONIVEL'
    | 'TEMPO_LIMITE'
    | 'CONFLITO_CONVERSA',
  mensagem: string,
  podeTentarNovamente: boolean,
  idCorrelacao: string,
): RespostaConversaV1 {
  return {
    sucesso: false,
    versao: VERSAO_CONTRATO_CONVERSA_V1,
    erro: { codigo, mensagem, podeTentarNovamente, idCorrelacao },
  };
}
