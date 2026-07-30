export type CabecalhosCredenciaisBackend = Readonly<
  Record<string, string>
>;

export interface ProvedorCredenciaisBackend {
  obterCabecalhos(
    sinal?: AbortSignal,
  ): Promise<CabecalhosCredenciaisBackend>;
}

const CABECALHOS_RESERVADOS = new Set([
  'accept',
  'content-length',
  'content-type',
  'host',
  'x-execution-id',
  'x-flesch-client',
]);

export class ErroCredenciaisBackend extends Error {
  constructor() {
    super('Não foi possível preparar as credenciais do backend.');
    this.name = 'ErroCredenciaisBackend';
  }
}

export function validarCabecalhosCredenciais(
  valor: unknown,
): CabecalhosCredenciaisBackend {
  if (
    typeof valor !== 'object' ||
    valor === null ||
    Array.isArray(valor)
  ) {
    throw new ErroCredenciaisBackend();
  }

  const entradas = Object.entries(valor);
  if (entradas.length === 0) {
    throw new ErroCredenciaisBackend();
  }

  const cabecalhos: Record<string, string> = {};
  for (const [nome, conteudo] of entradas) {
    const nomeNormalizado = nome.trim().toLowerCase();
    if (
      !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(nome) ||
      CABECALHOS_RESERVADOS.has(nomeNormalizado) ||
      typeof conteudo !== 'string' ||
      conteudo.trim().length === 0 ||
      /[\r\n]/.test(conteudo)
    ) {
      throw new ErroCredenciaisBackend();
    }
    cabecalhos[nome] = conteudo;
  }

  return cabecalhos;
}
