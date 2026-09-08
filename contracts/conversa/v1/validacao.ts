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
  if (dados.ferramentas !== undefined && (!Array.isArray(dados.ferramentas) || dados.ferramentas.length > 8 || dados.ferramentas.some((item) => typeof item !== 'string' || !ID.test(item)) || new Set(dados.ferramentas).size !== dados.ferramentas.length)) {
    return { valido: false, mensagem: 'ferramentas invalido.' };
  }
  const resultado = validarResultadoFerramenta(dados.resultadoFerramenta);
  if (!resultado.valido) return resultado;
  const permitidas = new Set(['versao', 'conversaId', 'turnoId', 'mensagem', 'ferramentas', 'resultadoFerramenta']);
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
      ...(dados.ferramentas === undefined ? {} : { ferramentas: Object.freeze([...(dados.ferramentas as string[])]) }),
      ...(resultado.valor === undefined ? {} : { resultadoFerramenta: resultado.valor }),
    },
  };
}

function validarResultadoFerramenta(valor: unknown): Readonly<{ valido: true; valor?: SolicitacaoConversaV1['resultadoFerramenta'] }> | Readonly<{ valido: false; mensagem: string }> {
  if (valor === undefined) return { valido: true };
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return { valido: false, mensagem: 'resultadoFerramenta invalido.' };
  const dados = valor as Record<string, unknown>;
  if (Object.keys(dados).some((chave) => !['chamadaId', 'nome', 'sucesso', 'conteudo'].includes(chave)) || typeof dados.chamadaId !== 'string' || !ID.test(dados.chamadaId) || typeof dados.nome !== 'string' || !ID.test(dados.nome) || typeof dados.sucesso !== 'boolean' || !('conteudo' in dados)) return { valido: false, mensagem: 'resultadoFerramenta invalido.' };
  try { if (JSON.stringify(dados.conteudo).length > 32_000) return { valido: false, mensagem: 'resultadoFerramenta excede o limite.' }; }
  catch { return { valido: false, mensagem: 'resultadoFerramenta invalido.' }; }
  return { valido: true, valor: { chamadaId: dados.chamadaId, nome: dados.nome, sucesso: dados.sucesso, conteudo: dados.conteudo } };
}
