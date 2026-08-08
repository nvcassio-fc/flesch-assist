import { RespostaAssistente } from '../resposta-assistente';
import { ContextoGlobal } from './contexto-global';

export type IdFerramenta =
  | 'agenda'
  | 'conversa'
  | 'diagnostico'
  | (string & {});

export type CategoriaFerramenta =
  | 'produtividade'
  | 'automotivo'
  | 'conhecimento'
  | 'pessoal'
  | 'sistema'
  | 'conversa';

export type PoliticaConfirmacao =
  | 'nunca'
  | 'sempre'
  | 'conforme_acao';

export type MetadadosFerramenta = Readonly<{
  id: IdFerramenta;
  nome: string;
  descricao: string;
  categoria: CategoriaFerramenta;
  prioridade: number;
  confirmacao: PoliticaConfirmacao;
  funcionaOffline: boolean;
  dependeDeBackend: boolean;
  usaIA: boolean;
}>;

export type ChamadaFerramenta<TArgumentos = unknown> = Readonly<{
  idExecucao: string;
  idChamada?: string;
  ferramenta: IdFerramenta;
  acao: string;
  argumentos: TArgumentos;
}>;

export type ResultadoReconhecimento<TArgumentos = unknown> = Readonly<{
  ferramenta: IdFerramenta;
  acao: string;
  argumentos: TArgumentos;
  confianca: number;
}>;

export interface Ferramenta<TArgumentos = unknown> {
  readonly metadados: MetadadosFerramenta;

  // O reconhecimento é centralizado no roteador na Etapa 3.0. Este ponto
  // opcional permite distribuí-lo futuramente sem alterar o executor.
  reconhecer?(
    contexto: ContextoGlobal
  ): ResultadoReconhecimento<TArgumentos> | null;

  executar(
    chamada: ChamadaFerramenta<TArgumentos>,
    contexto: ContextoGlobal
  ): Promise<RespostaAssistente>;
}
