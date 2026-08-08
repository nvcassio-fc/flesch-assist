import type { IdFerramenta, PoliticaConfirmacao } from './ferramenta';

export type TipoPropriedadeFerramenta = 'string' | 'number' | 'boolean';

export type EsquemaArgumentosFerramenta = Readonly<{
  tipo: 'object';
  propriedades: Readonly<
    Record<
      string,
      Readonly<{
        tipo: TipoPropriedadeFerramenta;
        descricao: string;
        valoresPermitidos?: readonly (string | number | boolean)[];
      }>
    >
  >;
  obrigatorios: readonly string[];
  permitePropriedadesAdicionais: boolean;
}>;

export type LocalExecucaoFerramenta = 'aplicativo' | 'backend';
export type EfeitoFerramenta = 'leitura' | 'efeito_colateral';

export type DefinicaoFerramentaOrquestrador = Readonly<{
  nome: string;
  descricao: string;
  ferramenta: IdFerramenta;
  acao: string;
  argumentos: EsquemaArgumentosFerramenta;
  localExecucao: LocalExecucaoFerramenta;
  efeito: EfeitoFerramenta;
  confirmacao: PoliticaConfirmacao;
  disponivelAoOrquestrador: boolean;
}>;
