import type { ValorJson } from './valor-json';

export type CodigoErroValidacaoContratoV1 =
  | 'campo_obrigatorio'
  | 'tipo_invalido'
  | 'valor_invalido'
  | 'limite_excedido'
  | 'campo_desconhecido'
  | 'invariante_violada';

export type ErroValidacaoContratoV1 = Readonly<{
  caminho: string;
  codigo: CodigoErroValidacaoContratoV1;
  mensagem: string;
}>;

export type ResultadoValidacaoContratoV1<T> =
  | Readonly<{ valido: true; valor: T }>
  | Readonly<{
      valido: false;
      erros: readonly ErroValidacaoContratoV1[];
    }>;

export function ehRegistro(
  valor: unknown,
): valor is Record<string, unknown> {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

export function adicionarErro(
  erros: ErroValidacaoContratoV1[],
  caminho: string,
  codigo: CodigoErroValidacaoContratoV1,
  mensagem: string,
) {
  erros.push({ caminho, codigo, mensagem });
}

export function validarChavesConhecidas(
  valor: Record<string, unknown>,
  conhecidas: readonly string[],
  caminho: string,
  erros: ErroValidacaoContratoV1[],
) {
  const permitidas = new Set(conhecidas);
  Object.keys(valor).forEach((chave) => {
    if (!permitidas.has(chave)) {
      adicionarErro(
        erros,
        `${caminho}.${chave}`,
        'campo_desconhecido',
        'Campo não previsto pelo contrato V1.',
      );
    }
  });
}

export function validarTexto(
  valor: unknown,
  caminho: string,
  erros: ErroValidacaoContratoV1[],
  opcoes: Readonly<{
    obrigatorio?: boolean;
    tamanhoMaximo?: number;
  }> = {},
) {
  if (valor === undefined) {
    if (opcoes.obrigatorio) {
      adicionarErro(
        erros,
        caminho,
        'campo_obrigatorio',
        'Campo obrigatório.',
      );
    }
    return;
  }

  if (typeof valor !== 'string') {
    adicionarErro(
      erros,
      caminho,
      'tipo_invalido',
      'Esperado texto.',
    );
    return;
  }

  if (opcoes.obrigatorio && valor.trim().length === 0) {
    adicionarErro(
      erros,
      caminho,
      'valor_invalido',
      'O texto não pode ser vazio.',
    );
  }

  if (
    opcoes.tamanhoMaximo !== undefined &&
    valor.length > opcoes.tamanhoMaximo
  ) {
    adicionarErro(
      erros,
      caminho,
      'limite_excedido',
      `O texto excede ${opcoes.tamanhoMaximo} caracteres.`,
    );
  }
}

export function validarDataIsoCompleta(
  valor: unknown,
  caminho: string,
  erros: ErroValidacaoContratoV1[],
) {
  validarTexto(valor, caminho, erros, {
    obrigatorio: true,
    tamanhoMaximo: 40,
  });

  if (
    typeof valor !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
      valor,
    ) ||
    Number.isNaN(Date.parse(valor))
  ) {
    adicionarErro(
      erros,
      caminho,
      'valor_invalido',
      'Esperada data ISO 8601 completa com fuso ou offset.',
    );
  }
}

export function validarListaDeTextos(
  valor: unknown,
  caminho: string,
  erros: ErroValidacaoContratoV1[],
  tamanhoMaximoItem = 500,
) {
  if (!Array.isArray(valor)) {
    adicionarErro(
      erros,
      caminho,
      valor === undefined ? 'campo_obrigatorio' : 'tipo_invalido',
      'Esperada uma lista de textos.',
    );
    return;
  }

  valor.forEach((item, indice) =>
    validarTexto(item, `${caminho}[${indice}]`, erros, {
      obrigatorio: true,
      tamanhoMaximo: tamanhoMaximoItem,
    }),
  );
}

export function ehValorJson(
  valor: unknown,
  visitados = new Set<object>(),
): valor is ValorJson {
  if (
    valor === null ||
    typeof valor === 'string' ||
    typeof valor === 'boolean'
  ) {
    return true;
  }

  if (typeof valor === 'number') {
    return Number.isFinite(valor);
  }

  if (typeof valor !== 'object') {
    return false;
  }

  if (visitados.has(valor)) {
    return false;
  }
  visitados.add(valor);

  if (Array.isArray(valor)) {
    const valido = valor.every((item) => ehValorJson(item, visitados));
    visitados.delete(valor);
    return valido;
  }

  if (Object.getPrototypeOf(valor) !== Object.prototype) {
    visitados.delete(valor);
    return false;
  }

  const valido = Object.values(valor).every((item) =>
    ehValorJson(item, visitados),
  );
  visitados.delete(valor);
  return valido;
}

export function concluirValidacao<T>(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
): ResultadoValidacaoContratoV1<T> {
  return erros.length === 0
    ? { valido: true, valor: valor as T }
    : { valido: false, erros };
}
