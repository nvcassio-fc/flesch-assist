export type CabecalhosRequisicao = Readonly<
  Record<string, string | readonly string[] | undefined>
>;

export type ContextoAutenticacaoRequisicao = Readonly<{
  metodo: string;
  rota: string;
  cabecalhos: CabecalhosRequisicao;
  idCorrelacao: string;
  requestId: string;
  sinal: AbortSignal;
}>;

export type ResultadoAutenticacao =
  | Readonly<{
      autenticado: true;
      identidade: Readonly<{ clienteId: string }>;
    }>
  | Readonly<{
      autenticado: false;
      motivo:
        | 'credencial_ausente'
        | 'credencial_invalida'
        | 'acesso_proibido'
        | 'servico_indisponivel';
    }>;

export interface AutenticadorRequisicao {
  autenticar(
    contexto: ContextoAutenticacaoRequisicao,
  ): Promise<ResultadoAutenticacao>;
}
