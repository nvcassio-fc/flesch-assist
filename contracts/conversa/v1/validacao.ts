import {
  VERSAO_CONTRATO_CONVERSA_V1,
  type SolicitacaoConversaV1,
} from './contratos';

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function validarSolicitacaoConversaV1(valor: unknown):
  | Readonly<{ valido: true; valor: SolicitacaoConversaV1 }>
  | Readonly<{ valido: false; mensagem: string }> {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) {
    return { valido: false, mensagem: 'O corpo deve ser um objeto JSON.' };
  }
  const dados = valor as Record<string, unknown>;
  if (dados.versao !== VERSAO_CONTRATO_CONVERSA_V1) {
    return { valido: false, mensagem: 'Versão conversacional não suportada.' };
  }
  if (typeof dados.conversaId !== 'string' || !ID.test(dados.conversaId)) {
    return { valido: false, mensagem: 'conversaId inválido.' };
  }
  if (typeof dados.turnoId !== 'string' || !ID.test(dados.turnoId)) {
    return { valido: false, mensagem: 'turnoId inválido.' };
  }
  if (
    typeof dados.mensagem !== 'string' ||
    dados.mensagem.trim().length === 0 ||
    dados.mensagem.length > 8_000
  ) {
    return { valido: false, mensagem: 'mensagem deve possuir entre 1 e 8000 caracteres.' };
  }
  const permitidas = new Set(['versao', 'conversaId', 'turnoId', 'mensagem']);
  if (Object.keys(dados).some((chave) => !permitidas.has(chave))) {
    return { valido: false, mensagem: 'O corpo contém campos não suportados.' };
  }
  return {
    valido: true,
    valor: {
      versao: VERSAO_CONTRATO_CONVERSA_V1,
      conversaId: dados.conversaId,
      turnoId: dados.turnoId,
      mensagem: dados.mensagem.trim(),
    },
  };
}
