import type { EsquemaArgumentosFerramenta } from '../../types/ferramentas/definicao-ferramenta-orquestrador';

export function validarArgumentosFerramenta(
  argumentos: Readonly<Record<string, unknown>>,
  esquema: EsquemaArgumentosFerramenta
) {
  const chaves = Object.keys(argumentos);

  for (const obrigatorio of esquema.obrigatorios) {
    if (!(obrigatorio in argumentos)) {
      throw new Error(`Argumento obrigatório ausente: ${obrigatorio}.`);
    }
  }

  for (const chave of chaves) {
    const propriedade = esquema.propriedades[chave];
    if (!propriedade) {
      if (!esquema.permitePropriedadesAdicionais) {
        throw new Error(`Argumento não permitido: ${chave}.`);
      }
      continue;
    }

    const valor = argumentos[chave];
    if (typeof valor !== propriedade.tipo) {
      throw new Error(`Tipo inválido para o argumento ${chave}.`);
    }
    if (
      propriedade.valoresPermitidos &&
      !(propriedade.valoresPermitidos as readonly unknown[]).includes(valor)
    ) {
      throw new Error(`Valor inválido para o argumento ${chave}.`);
    }
  }
}
