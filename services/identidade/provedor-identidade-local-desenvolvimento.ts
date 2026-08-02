import * as Crypto from 'expo-crypto';

import {
  TIPO_IDENTIDADE_LOCAL_DESENVOLVIMENTO,
  VERSAO_IDENTIDADE_LOCAL_DESENVOLVIMENTO,
  type IdentidadeLocalDesenvolvimento,
} from '../../types/identidade/identidade-usuario';
import type { ReactNode } from 'react';
import type {
  ManipuladoresInteracaoIdentidade,
  ProvedorIdentidadeUsuario,
} from './provedor-identidade-usuario';
import { RepositorioIdentidadeLocal } from './repositorio-identidade-local';
import { normalizarNomePreferido } from './validacao-identidade-local';

export type DependenciasIdentidadeLocal = Readonly<{
  gerarInstalacaoId?: () => string;
  agoraIso?: () => string;
  renderizarInteracao: (
    opcoes: Readonly<{
      criarIdentidade(nomePreferido: string): Promise<IdentidadeLocalDesenvolvimento>;
      manipuladores: ManipuladoresInteracaoIdentidade;
    }>,
  ) => ReactNode;
}>;

export class ProvedorIdentidadeLocalDesenvolvimento
  implements ProvedorIdentidadeUsuario
{
  constructor(
    private readonly repositorio = new RepositorioIdentidadeLocal(),
    private readonly dependencias: DependenciasIdentidadeLocal,
  ) {}

  async obterEstado() {
    const identidade = await this.repositorio.obter();
    return identidade
      ? ({ tipo: 'pronta', identidade } as const)
      : ({ tipo: 'interacao_necessaria' } as const);
  }

  renderizarInteracao(
    manipuladores: ManipuladoresInteracaoIdentidade,
  ) {
    return this.dependencias.renderizarInteracao({
      criarIdentidade: (nome) => this.criarIdentidade(nome),
      manipuladores,
    });
  }

  async criarIdentidade(nomePreferido: string) {
    const existente = await this.repositorio.obter();
    if (existente) return existente;

    const identidade: IdentidadeLocalDesenvolvimento = {
      tipo: TIPO_IDENTIDADE_LOCAL_DESENVOLVIMENTO,
      versao: VERSAO_IDENTIDADE_LOCAL_DESENVOLVIMENTO,
      nomePreferido: normalizarNomePreferido(nomePreferido),
      instalacaoId:
        this.dependencias.gerarInstalacaoId?.() ?? Crypto.randomUUID(),
      criadaEm: this.dependencias.agoraIso?.() ?? new Date().toISOString(),
    };
    await this.repositorio.salvar(identidade);
    return identidade;
  }

  async atualizarNomePreferido(nomePreferido: string) {
    const existente = await this.repositorio.obter();
    if (!existente) {
      throw new Error('Identidade local ainda não foi criada.');
    }
    const atualizada = {
      ...existente,
      nomePreferido: normalizarNomePreferido(nomePreferido),
    };
    await this.repositorio.salvar(atualizada);
    return atualizada;
  }
}
