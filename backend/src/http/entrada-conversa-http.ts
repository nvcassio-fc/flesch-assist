import { validarSolicitacaoConversaV1, type SolicitacaoConversaV1 } from '@flesch/contracts/conversa/v1';

export type ResultadoEntradaConversaHttp =
  | Readonly<{ valida: true; solicitacao: SolicitacaoConversaV1 }>
  | Readonly<{ valida: false; status: 400 | 422; mensagem: string }>;

export function interpretarEntradaConversa(texto: string): ResultadoEntradaConversaHttp {
  let corpo: unknown;
  try { corpo = JSON.parse(texto) as unknown; }
  catch { return { valida: false, status: 400, mensagem: 'O corpo nao contem JSON valido.' }; }
  const validacao = validarSolicitacaoConversaV1(corpo);
  return validacao.valido
    ? { valida: true, solicitacao: validacao.valor }
    : { valida: false, status: 422, mensagem: validacao.mensagem };
}
