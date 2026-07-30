import { describe, expect, it } from 'vitest';

import {
  desserializarRespostaDiagnosticoV1,
  ErroDesserializacaoResposta,
  ErroSerializacaoSolicitacao,
  serializarSolicitacaoDiagnosticoV1,
} from '../serializacao-contrato';
import {
  criarRespostaSucessoTeste,
  criarSolicitacaoTeste,
  respostaJson,
} from './apoio';

describe('serialização do contrato de diagnóstico', () => {
  it('preserva a solicitação V1 e caracteres Unicode', () => {
    const solicitacao = criarSolicitacaoTeste({
      pergunta: 'O veículo faz ruído ao acelerar? 🚗',
    });

    expect(JSON.parse(serializarSolicitacaoDiagnosticoV1(solicitacao))).toEqual(
      solicitacao,
    );
  });

  it('rejeita solicitação incompatível antes do envio', () => {
    expect(() =>
      serializarSolicitacaoDiagnosticoV1({
        ...criarSolicitacaoTeste(),
        execucaoId: '',
      }),
    ).toThrow(ErroSerializacaoSolicitacao);
  });

  it('desserializa uma resposta V1 válida', async () => {
    await expect(
      desserializarRespostaDiagnosticoV1(
        respostaJson(criarRespostaSucessoTeste()),
        512 * 1_024,
      ),
    ).resolves.toEqual(criarRespostaSucessoTeste());
  });

  it.each([
    ['', 'corpo_ausente'],
    ['{', 'json_invalido'],
    [JSON.stringify({ sucesso: true }), 'contrato_invalido'],
  ] as const)('rejeita corpo incompatível: %s', async (corpo, motivo) => {
    await expect(
      desserializarRespostaDiagnosticoV1(
        new Response(corpo, { status: 200 }),
        512 * 1_024,
      ),
    ).rejects.toMatchObject({ motivo });
  });

  it('rejeita Content-Length acima do limite antes de ler o corpo', async () => {
    const resposta = new Response('{}', {
      headers: { 'Content-Length': '1000' },
    });

    await expect(
      desserializarRespostaDiagnosticoV1(resposta, 100),
    ).rejects.toMatchObject({
      motivo: 'corpo_excessivo',
    });
  });

  it('mede o corpo em bytes UTF-8', async () => {
    const resposta = new Response(JSON.stringify({ mensagem: 'á'.repeat(20) }));

    await expect(
      desserializarRespostaDiagnosticoV1(resposta, 30),
    ).rejects.toBeInstanceOf(ErroDesserializacaoResposta);
  });
});
