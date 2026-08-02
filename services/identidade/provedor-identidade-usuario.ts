import type { ReactNode } from 'react';

import type { IdentidadeUsuario } from '../../types/identidade/identidade-usuario';

export type EstadoProvedorIdentidadeUsuario =
  | Readonly<{ tipo: 'pronta'; identidade: IdentidadeUsuario }>
  | Readonly<{ tipo: 'interacao_necessaria' }>;

export type ManipuladoresInteracaoIdentidade = Readonly<{
  aoConcluir(identidade: IdentidadeUsuario): void;
  aoFalhar(): void;
}>;

export interface ProvedorIdentidadeUsuario {
  obterEstado(): Promise<EstadoProvedorIdentidadeUsuario>;
  renderizarInteracao(
    manipuladores: ManipuladoresInteracaoIdentidade,
  ): ReactNode;
  atualizarNomePreferido(nomePreferido: string): Promise<IdentidadeUsuario>;
}
