import { RespostaAssistente } from '../resposta-assistente';
import { IdFerramenta } from './ferramenta';

export type EtapaDoPlano = Readonly<{
  id: string;
  ferramenta: IdFerramenta;
  acao: string;
  argumentos: Readonly<Record<string, unknown>>;
  dependeDe: readonly string[];
  requerConfirmacao: boolean;
}>;

export type PlanoDeExecucao = Readonly<{
  id: string;
  objetivo: string;
  estrategia: 'sequencial';
  etapas: readonly EtapaDoPlano[];
}>;

export type ResultadoDoPlano = RespostaAssistente;
