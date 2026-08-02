export const TIPO_IDENTIDADE_LOCAL_DESENVOLVIMENTO =
  'desenvolvimento_local' as const;
export const VERSAO_IDENTIDADE_LOCAL_DESENVOLVIMENTO = 1 as const;

export type IdentidadeLocalDesenvolvimento = Readonly<{
  tipo: typeof TIPO_IDENTIDADE_LOCAL_DESENVOLVIMENTO;
  versao: typeof VERSAO_IDENTIDADE_LOCAL_DESENVOLVIMENTO;
  nomePreferido: string;
  instalacaoId: string;
  criadaEm: string;
}>;

// União preparada para receber uma identidade autenticada futura sem alterar
// os consumidores da identidade atual.
export type IdentidadeUsuario = IdentidadeLocalDesenvolvimento;
