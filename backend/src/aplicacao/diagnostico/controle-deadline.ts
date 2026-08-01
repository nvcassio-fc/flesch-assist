export type CausaInterrupcaoDiagnostico =
  | 'cancelamento'
  | 'deadline';

export class ErroInterrupcaoDiagnostico extends Error {
  constructor(readonly causa: CausaInterrupcaoDiagnostico) {
    super(
      causa === 'deadline'
        ? 'O deadline da análise foi atingido.'
        : 'A análise foi cancelada.',
    );
    this.name = 'ErroInterrupcaoDiagnostico';
  }
}

export async function executarComDeadline<T>(
  operacao: (sinal: AbortSignal) => Promise<T>,
  deadlineMs: number,
  sinalExterno?: AbortSignal,
): Promise<T> {
  const controlador = new AbortController();
  let causa: CausaInterrupcaoDiagnostico | undefined;
  let rejeitarInterrupcao:
    | ((erro: ErroInterrupcaoDiagnostico) => void)
    | undefined;

  const interromper = (novaCausa: CausaInterrupcaoDiagnostico) => {
    if (causa) {
      return;
    }
    causa = novaCausa;
    rejeitarInterrupcao?.(new ErroInterrupcaoDiagnostico(causa));
    controlador.abort();
  };
  const aoCancelarExternamente = () => interromper('cancelamento');

  if (sinalExterno?.aborted) {
    aoCancelarExternamente();
  } else {
    sinalExterno?.addEventListener('abort', aoCancelarExternamente, {
      once: true,
    });
  }

  if (causa) {
    sinalExterno?.removeEventListener(
      'abort',
      aoCancelarExternamente,
    );
    throw new ErroInterrupcaoDiagnostico(causa);
  }

  const interrupcao = new Promise<never>((_, reject) => {
    rejeitarInterrupcao = reject;
  });
  const timer = setTimeout(() => interromper('deadline'), deadlineMs);

  try {
    return await Promise.race([
      operacao(controlador.signal),
      interrupcao,
    ]);
  } finally {
    clearTimeout(timer);
    sinalExterno?.removeEventListener(
      'abort',
      aoCancelarExternamente,
    );
    rejeitarInterrupcao = undefined;
  }
}
