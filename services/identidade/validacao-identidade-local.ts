import {
  TIPO_IDENTIDADE_LOCAL_DESENVOLVIMENTO,
  VERSAO_IDENTIDADE_LOCAL_DESENVOLVIMENTO,
  type IdentidadeLocalDesenvolvimento,
} from '../../types/identidade/identidade-usuario';

export const TAMANHO_MAXIMO_NOME_PREFERIDO = 80;
const FORMATO_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizarNomePreferido(nome: string) {
  const normalizado = nome.trim().replace(/\s+/g, ' ');
  if (
    normalizado.length === 0 ||
    normalizado.length > TAMANHO_MAXIMO_NOME_PREFERIDO ||
    /[\u0000-\u001f\u007f]/.test(normalizado)
  ) {
    throw new Error('Nome preferido inválido.');
  }
  return normalizado;
}

export function identidadeLocalEhValida(
  valor: unknown,
): valor is IdentidadeLocalDesenvolvimento {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    return false;
  }
  const identidade = valor as Record<string, unknown>;
  return (
    identidade.tipo === TIPO_IDENTIDADE_LOCAL_DESENVOLVIMENTO &&
    identidade.versao === VERSAO_IDENTIDADE_LOCAL_DESENVOLVIMENTO &&
    typeof identidade.nomePreferido === 'string' &&
    (() => {
      try {
        return normalizarNomePreferido(identidade.nomePreferido) ===
          identidade.nomePreferido;
      } catch {
        return false;
      }
    })() &&
    typeof identidade.instalacaoId === 'string' &&
    FORMATO_UUID.test(identidade.instalacaoId) &&
    typeof identidade.criadaEm === 'string' &&
    !Number.isNaN(Date.parse(identidade.criadaEm))
  );
}
