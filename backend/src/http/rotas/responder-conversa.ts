import { VERSAO_CONTRATO_CONVERSA_V1, type CodigoErroConversaV1, type RespostaConversaV1 } from '@flesch/contracts/conversa/v1';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';

import { ErroExecucaoConversaCancelada } from '../../aplicacao/conversa/caso-de-uso-responder-conversa';
import type { ComposicaoBackend } from '../../composicao/composicao-backend';
import { composicaoConversaEstaPronta } from '../../composicao/composicao-backend';
import type { ResultadoAutenticacao } from '../autenticacao/autenticador-requisicao';
import { ROTA_CONVERSA_V1 } from '../configuracao-http';
import { criarControleConexao } from '../controle-conexao';
import { ErroLeituraCorpo, lerCorpoLimitado } from '../corpo-requisicao';
import { corpoDeclaradoExcedeLimite, tipoConteudoEhJson } from '../entrada-diagnostico-http';
import { interpretarEntradaConversa } from '../entrada-conversa-http';
import { enviarJson } from '../respostas-http';

function respostaErro(codigo: CodigoErroConversaV1, mensagem: string, podeTentarNovamente: boolean, idCorrelacao: string): RespostaConversaV1 {
  return { sucesso: false, versao: VERSAO_CONTRATO_CONVERSA_V1, erro: { codigo, mensagem, podeTentarNovamente, idCorrelacao } };
}

function statusResposta(resposta: RespostaConversaV1) {
  if (resposta.sucesso) return 200;
  return ({ REQUISICAO_INVALIDA: 422, SERVICO_INDISPONIVEL: 503, LIMITE_ATINGIDO: 429, HISTORICO_EXCEDIDO: 413, TEMPO_LIMITE: 504, CONFLITO_CONVERSA: 409, ERRO_INTERNO: 500 } as const)[resposta.erro.codigo];
}

export async function responderConversaHttp(requisicao: IncomingMessage, respostaHttp: ServerResponse, composicao: ComposicaoBackend, opcoes: Readonly<{ idCorrelacao: string; requestId: string; limiteCorpoBytes: number }>) {
  const inicio = performance.now();
  const controle = criarControleConexao(requisicao, respostaHttp);
  let status: number | undefined;
  let codigoErro: string | undefined;
  let bytesRecebidos: number | undefined;
  let liberarConcorrencia: (() => void) | undefined;
  const enviarErro = (statusHttp: number, codigo: CodigoErroConversaV1, mensagem: string, recuperavel: boolean) => {
    const resposta = respostaErro(codigo, mensagem, recuperavel, opcoes.idCorrelacao);
    enviarJson(respostaHttp, statusHttp, resposta, opcoes.idCorrelacao);
    status = statusHttp; codigoErro = codigo;
  };
  try {
    if (!composicaoConversaEstaPronta(composicao)) { enviarErro(503, 'SERVICO_INDISPONIVEL', 'O servico conversacional nao esta disponivel agora.', true); return; }
    if (!tipoConteudoEhJson(requisicao)) { enviarErro(415, 'REQUISICAO_INVALIDA', 'O corpo deve usar application/json.', false); return; }
    if (corpoDeclaradoExcedeLimite(requisicao, opcoes.limiteCorpoBytes)) { enviarErro(413, 'REQUISICAO_INVALIDA', 'O corpo excede o limite permitido.', false); return; }
    const leitura = await lerCorpoLimitado(requisicao, opcoes.limiteCorpoBytes);
    bytesRecebidos = leitura.bytes;
    if (leitura.tipo === 'excessivo') { enviarErro(413, 'REQUISICAO_INVALIDA', 'O corpo excede o limite permitido.', false); return; }
    let autenticacao: ResultadoAutenticacao;
    try {
      autenticacao = await composicao.autenticador.autenticar({ metodo: 'POST', rota: ROTA_CONVERSA_V1, cabecalhos: requisicao.headers, idCorrelacao: opcoes.idCorrelacao, requestId: opcoes.requestId, sinal: controle.sinal });
    } catch {
      if (controle.estaAberta()) enviarErro(503, 'SERVICO_INDISPONIVEL', 'O servico de autenticacao nao esta disponivel agora.', true);
      return;
    }
    if (!controle.estaAberta()) return;
    if (!autenticacao.autenticado) {
      const statusAuth = autenticacao.motivo === 'acesso_proibido' ? 403 : autenticacao.motivo === 'servico_indisponivel' ? 503 : 401;
      enviarErro(statusAuth, 'SERVICO_INDISPONIVEL', statusAuth === 503 ? 'O servico de autenticacao nao esta disponivel agora.' : 'Nao foi possivel autenticar a solicitacao.', statusAuth === 503); return;
    }
    const rate = composicao.rateLimiter.consumir(autenticacao.identidade.clienteId);
    if (!rate.permitido) { respostaHttp.setHeader('Retry-After', Math.ceil(rate.tentarNovamenteEmMs / 1000)); enviarErro(429, 'LIMITE_ATINGIDO', 'O limite temporario do servico foi atingido.', true); return; }
    const entrada = interpretarEntradaConversa(leitura.texto);
    if (!entrada.valida) { enviarErro(entrada.status, 'REQUISICAO_INVALIDA', entrada.mensagem, false); return; }
    liberarConcorrencia = composicao.limiteConcorrencia.tentarAdquirir();
    if (!liberarConcorrencia) { enviarErro(429, 'LIMITE_ATINGIDO', 'O limite de concorrencia foi atingido.', true); return; }
    if (!composicao.orcamento.tentarReservar(composicao.custoMaximoPorRequisicaoMicroUsd)) { enviarErro(429, 'LIMITE_ATINGIDO', 'O orcamento temporario foi atingido.', true); return; }
    const resposta = await composicao.casoDeUsoConversa.executar(entrada.solicitacao, { clienteId: autenticacao.identidade.clienteId, idCorrelacao: opcoes.idCorrelacao, sinal: controle.sinal });
    if (!controle.estaAberta()) return;
    status = statusResposta(resposta); codigoErro = resposta.sucesso ? undefined : resposta.erro.codigo;
    enviarJson(respostaHttp, status, resposta, opcoes.idCorrelacao);
  } catch (falha) {
    if (falha instanceof ErroExecucaoConversaCancelada || falha instanceof ErroLeituraCorpo || controle.foiDesconectada()) return;
    enviarErro(500, 'ERRO_INTERNO', 'Ocorreu uma falha interna na conversa.', false);
  } finally {
    try {
      composicao.registroOperacional.registrar({ tipo: controle.foiDesconectada() ? 'requisicao_cancelada' : status === undefined ? 'falha_interna' : 'requisicao_concluida', idCorrelacao: opcoes.idCorrelacao, requestId: opcoes.requestId, metodo: 'POST', rota: ROTA_CONVERSA_V1, duracaoMs: Math.max(0, performance.now() - inicio), ...(status === undefined ? {} : { statusHttp: status }), ...(codigoErro ? { codigoErro } : {}), ...(bytesRecebidos === undefined ? {} : { bytesRecebidos }) });
    } catch { /* observabilidade nao altera resposta */ }
    controle.limpar(); liberarConcorrencia?.();
    composicao.metricas.incrementar('backend_requisicoes_total', { rota: ROTA_CONVERSA_V1, status: String(status ?? 0) });
  }
}
