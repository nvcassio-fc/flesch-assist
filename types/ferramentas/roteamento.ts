import { IdFerramenta } from './ferramenta';

export type OrigemDecisao = 'regra-local' | 'fallback';

export type DecisaoRoteamento = Readonly<{
  tipo: 'ferramenta';
  ferramenta: IdFerramenta;
  acao: string;
  argumentos: Readonly<Record<string, unknown>>;
  origem: OrigemDecisao;
}>;
