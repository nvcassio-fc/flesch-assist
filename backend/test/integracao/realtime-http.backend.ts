import {
  MODELO_REALTIME_V1,
  type RespostaSessaoRealtimeV1,
} from '@flesch/contracts/realtime/v1';
import { afterEach, describe, expect, it } from 'vitest';

import { criarComposicaoBackend } from '../../src/composicao/composicao-backend';
import { ErroGeracaoSessaoRealtime } from '../../src/infra/realtime/openai/gerador-sessao-realtime-openai';
import { AutenticadorRequisicaoFalso } from '../apoio/autenticador-requisicao-falso';
import { GeradorSessaoRealtimeFalso } from '../apoio/gerador-sessao-realtime-falso';
import { ProvedorDiagnosticoControlado } from '../apoio/provedor-diagnostico-controlado';
import { iniciarServidorTeste } from '../apoio/servidor-teste';

const servidores: Awaited<ReturnType<typeof iniciarServidorTeste>>[] = [];

afterEach(async () => {
  await Promise.all(servidores.splice(0).map((item) => item.encerrar()));
});

async function abrir(
  gerador = new GeradorSessaoRealtimeFalso(),
  autenticador = new AutenticadorRequisicaoFalso(),
) {
  const composicao = criarComposicaoBackend({
    autenticador,
    provedor: new ProvedorDiagnosticoControlado(),
    geradorSessaoRealtime: gerador,
  });
  const servidor = await iniciarServidorTeste(composicao);
  servidores.push(servidor);
  return { servidor, gerador, autenticador };
}

function postar(urlBase: string, autorizado = true) {
  return fetch(`${urlBase}/v1/realtime/sessao`, {
    method: 'POST',
    headers: autorizado
      ? { Authorization: 'Teste credencial-secreta' }
      : {},
  });
}

describe('endpoint de sessão Realtime', () => {
  it('autentica e devolve somente a credencial efêmera necessária', async () => {
    const { servidor, gerador, autenticador } = await abrir();

    const resposta = await postar(servidor.urlBase);
    const corpo = (await resposta.json()) as RespostaSessaoRealtimeV1;

    expect(resposta.status).toBe(200);
    expect(corpo).toMatchObject({
      sucesso: true,
      versao: '1.0',
      clientSecret: 'efemero-de-teste-com-tamanho-suficiente',
      expiresAt: 1_800_000_000,
      model: MODELO_REALTIME_V1,
    });
    expect(autenticador.chamadas).toBe(1);
    expect(gerador.entradas).toHaveLength(1);
    expect(gerador.entradas[0].clienteId).toBe('cliente-teste');
    expect(JSON.stringify(corpo)).not.toContain('OPENAI_API_KEY');
  });

  it('não gera credencial quando a autenticação falha', async () => {
    const gerador = new GeradorSessaoRealtimeFalso();
    const { servidor } = await abrir(
      gerador,
      new AutenticadorRequisicaoFalso({
        autenticado: false,
        motivo: 'credencial_invalida',
      }),
    );

    const resposta = await postar(servidor.urlBase, false);

    expect(resposta.status).toBe(401);
    expect(gerador.entradas).toHaveLength(0);
  });

  it('mapeia falha externa para erro genérico sem devolver detalhes', async () => {
    const gerador = new GeradorSessaoRealtimeFalso(async () => {
      throw new ErroGeracaoSessaoRealtime('servico_indisponivel');
    });
    const { servidor } = await abrir(gerador);

    const resposta = await postar(servidor.urlBase);
    const corpo = (await resposta.json()) as RespostaSessaoRealtimeV1;

    expect(resposta.status).toBe(503);
    expect(corpo).toMatchObject({
      sucesso: false,
      erro: { codigo: 'SERVICO_INDISPONIVEL' },
    });
  });

  it('mantém a rota desabilitada em composições sem gerador', async () => {
    const composicao = criarComposicaoBackend({
      autenticador: new AutenticadorRequisicaoFalso(),
      provedor: new ProvedorDiagnosticoControlado(),
    });
    const servidor = await iniciarServidorTeste(composicao);
    servidores.push(servidor);

    expect((await postar(servidor.urlBase)).status).toBe(503);
  });
});
