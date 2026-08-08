import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../ferramentas/composicao', () => ({
  executarSistemaDeFerramentasDetalhado: vi.fn(),
}));

import {
  MENSAGEM_ERRO_PROCESSAMENTO,
  processarComando,
} from '../assistente';
import { executarSistemaDeFerramentasDetalhado } from '../ferramentas/composicao';

const executarSistemaMock = vi.mocked(executarSistemaDeFerramentasDetalhado);

describe('fachada do assistente', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('converte rejeição assíncrona do pipeline na resposta pública de erro', async () => {
    executarSistemaMock.mockRejectedValue(
      new Error('Falha interna simulada.')
    );

    await expect(processarComando('teste')).resolves.toEqual({
      tipo: 'conversa',
      texto: MENSAGEM_ERRO_PROCESSAMENTO,
      textoFalado: 'Não consegui processar esse comando agora.',
      erro: true,
    });
  });
});
