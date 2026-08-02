import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-crypto', () => ({
  randomUUID: () => '00000000-0000-4000-8000-000000000000',
}));

import { ProvedorIdentidadeLocalDesenvolvimento } from '../provedor-identidade-local-desenvolvimento';
import {
  CHAVE_IDENTIDADE_LOCAL,
  RepositorioIdentidadeLocal,
  type ArmazenamentoChaveValor,
} from '../repositorio-identidade-local';
import {
  identidadeLocalEhValida,
  normalizarNomePreferido,
} from '../validacao-identidade-local';

class ArmazenamentoMemoria implements ArmazenamentoChaveValor {
  readonly valores = new Map<string, string>();
  async getItem(chave: string) { return this.valores.get(chave) ?? null; }
  async setItem(chave: string, valor: string) { this.valores.set(chave, valor); }
}

const UUID_INSTALACAO = '123e4567-e89b-42d3-a456-426614174000';

function criarCenario() {
  const armazenamento = new ArmazenamentoMemoria();
  const repositorio = new RepositorioIdentidadeLocal(armazenamento);
  const provedor = new ProvedorIdentidadeLocalDesenvolvimento(repositorio, {
    gerarInstalacaoId: () => UUID_INSTALACAO,
    agoraIso: () => '2026-08-02T12:00:00.000Z',
    renderizarInteracao: () => null,
  });
  return { armazenamento, provedor, repositorio };
}

describe('identidade local temporária de desenvolvimento', () => {
  it('começa sem identidade e persiste nome e instalação na primeira execução', async () => {
    const { armazenamento, provedor } = criarCenario();
    await expect(provedor.obterEstado()).resolves.toEqual({
      tipo: 'interacao_necessaria',
    });
    const identidade = await provedor.criarIdentidade('  Cássio   Minerva  ');
    expect(identidade).toEqual({
      tipo: 'desenvolvimento_local',
      versao: 1,
      nomePreferido: 'Cássio Minerva',
      instalacaoId: UUID_INSTALACAO,
      criadaEm: '2026-08-02T12:00:00.000Z',
    });
    expect(armazenamento.valores.has(CHAVE_IDENTIDADE_LOCAL)).toBe(true);
  });

  it('restaura a identidade persistida sem solicitar outro nome', async () => {
    const { provedor } = criarCenario();
    const criada = await provedor.criarIdentidade('Cássio');
    await expect(provedor.obterEstado()).resolves.toEqual({
      tipo: 'pronta',
      identidade: criada,
    });
    await expect(provedor.criarIdentidade('Outro nome')).resolves.toEqual(criada);
  });

  it('atualiza o nome sem regenerar o identificador da instalação', async () => {
    const { provedor } = criarCenario();
    const criada = await provedor.criarIdentidade('Cássio');
    const atualizada = await provedor.atualizarNomePreferido('Minerva');
    expect(atualizada.nomePreferido).toBe('Minerva');
    expect(atualizada.instalacaoId).toBe(criada.instalacaoId);
    expect(atualizada.criadaEm).toBe(criada.criadaEm);
  });

  it('trata JSON corrompido e registros desconhecidos como ausentes', async () => {
    const { armazenamento, repositorio } = criarCenario();
    armazenamento.valores.set(CHAVE_IDENTIDADE_LOCAL, '{invalido');
    await expect(repositorio.obter()).resolves.toBeNull();
    armazenamento.valores.set(CHAVE_IDENTIDADE_LOCAL, JSON.stringify({ tipo: 'autenticada' }));
    await expect(repositorio.obter()).resolves.toBeNull();
  });

  it('valida nome, versão e UUID sem aceitar identificadores arbitrários', () => {
    expect(normalizarNomePreferido('  Ana   Maria ')).toBe('Ana Maria');
    expect(() => normalizarNomePreferido('   ')).toThrow();
    expect(identidadeLocalEhValida({
      tipo: 'desenvolvimento_local',
      versao: 1,
      nomePreferido: 'Ana',
      instalacaoId: 'nao-e-uuid',
      criadaEm: '2026-08-02T12:00:00.000Z',
    })).toBe(false);
  });
});
