import AsyncStorage from '@react-native-async-storage/async-storage';

import type { IdentidadeLocalDesenvolvimento } from '../../types/identidade/identidade-usuario';
import { identidadeLocalEhValida } from './validacao-identidade-local';

export const CHAVE_IDENTIDADE_LOCAL =
  '@flesch-assist/identidade-local-desenvolvimento/v1';

export interface ArmazenamentoChaveValor {
  getItem(chave: string): Promise<string | null>;
  setItem(chave: string, valor: string): Promise<void>;
}

export class RepositorioIdentidadeLocal {
  constructor(
    private readonly armazenamento: ArmazenamentoChaveValor = AsyncStorage,
  ) {}

  async obter() {
    const serializado = await this.armazenamento.getItem(
      CHAVE_IDENTIDADE_LOCAL,
    );
    if (serializado === null) return null;
    try {
      const valor: unknown = JSON.parse(serializado);
      return identidadeLocalEhValida(valor) ? valor : null;
    } catch {
      return null;
    }
  }

  async salvar(identidade: IdentidadeLocalDesenvolvimento) {
    if (!identidadeLocalEhValida(identidade)) {
      throw new Error('Identidade local inválida.');
    }
    await this.armazenamento.setItem(
      CHAVE_IDENTIDADE_LOCAL,
      JSON.stringify(identidade),
    );
  }
}
