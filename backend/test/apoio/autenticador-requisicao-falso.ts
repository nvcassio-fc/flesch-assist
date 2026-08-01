import type {
  AutenticadorRequisicao,
  ContextoAutenticacaoRequisicao,
  ResultadoAutenticacao,
} from '../../src/http/autenticacao/autenticador-requisicao';

export class AutenticadorRequisicaoFalso
  implements AutenticadorRequisicao
{
  chamadas = 0;

  constructor(
    private readonly resultado: ResultadoAutenticacao = {
      autenticado: true,
      identidade: { clienteId: 'cliente-teste' },
    },
  ) {}

  async autenticar(
    contexto: ContextoAutenticacaoRequisicao,
  ): Promise<ResultadoAutenticacao> {
    this.chamadas += 1;
    if (contexto.sinal.aborted) {
      throw new DOMException('Operação cancelada.', 'AbortError');
    }
    return this.resultado;
  }
}
