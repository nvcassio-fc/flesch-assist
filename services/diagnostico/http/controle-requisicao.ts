import type { CausaInterrupcaoRequisicao } from './tipos-http';

export class ErroInterrupcaoRequisicao extends Error {
  constructor(readonly causa: CausaInterrupcaoRequisicao) {
    super(
      causa === 'timeout'
        ? 'Tempo limite da requisição atingido.'
        : 'Requisição cancelada.',
    );
    this.name = 'ErroInterrupcaoRequisicao';
  }
}

export type ControleRequisicao = Readonly<{
  sinal: AbortSignal;
  obterCausa(): CausaInterrupcaoRequisicao | undefined;
  aguardar<T>(operacao: Promise<T>): Promise<T>;
  limpar(): void;
}>;

export function criarControleRequisicao(
  timeoutMs: number,
  sinalExterno?: AbortSignal,
): ControleRequisicao {
  const controlador = new AbortController();
  let causa: CausaInterrupcaoRequisicao | undefined;
  let encerrado = false;

  const interromper = (novaCausa: CausaInterrupcaoRequisicao) => {
    if (causa || encerrado) {
      return;
    }
    causa = novaCausa;
    controlador.abort();
  };

  const cancelarExternamente = () => interromper('cancelamento');
  if (sinalExterno?.aborted) {
    cancelarExternamente();
  } else {
    sinalExterno?.addEventListener('abort', cancelarExternamente, {
      once: true,
    });
  }

  const timer = setTimeout(() => interromper('timeout'), timeoutMs);

  return {
    sinal: controlador.signal,
    obterCausa() {
      return causa;
    },
    aguardar<T>(operacao: Promise<T>): Promise<T> {
      if (causa) {
        return Promise.reject(new ErroInterrupcaoRequisicao(causa));
      }

      return new Promise<T>((resolve, reject) => {
        const aoAbortar = () =>
          reject(
            new ErroInterrupcaoRequisicao(causa ?? 'cancelamento'),
          );
        controlador.signal.addEventListener('abort', aoAbortar, {
          once: true,
        });

        operacao.then(
          (valor) => {
            controlador.signal.removeEventListener('abort', aoAbortar);
            resolve(valor);
          },
          (erro) => {
            controlador.signal.removeEventListener('abort', aoAbortar);
            reject(erro);
          },
        );
      });
    },
    limpar() {
      encerrado = true;
      clearTimeout(timer);
      sinalExterno?.removeEventListener(
        'abort',
        cancelarExternamente,
      );
    },
  };
}
