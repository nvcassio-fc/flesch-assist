import { request } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';

import { criarComposicaoBackend } from '../../src/composicao/composicao-backend';
import type { ResultadoInternoProvedorDiagnostico } from '../../src/dominio/diagnostico/resultado-interno-provedor-diagnostico';
import { AutenticadorRequisicaoFalso } from '../apoio/autenticador-requisicao-falso';
import {
  resultadoInternoValido,
  solicitacaoValida,
} from '../apoio/fixtures-diagnostico';
import { ProvedorDiagnosticoControlado } from '../apoio/provedor-diagnostico-controlado';
import { RegistroOperacionalFalso } from '../apoio/registro-operacional-falso';
import { iniciarServidorTeste } from '../apoio/servidor-teste';

type ServidorTeste = Awaited<ReturnType<typeof iniciarServidorTeste>>;
let servidor: ServidorTeste | undefined;

afterEach(async () => {
  await servidor?.encerrar();
  servidor = undefined;
});

function promessaControlada<T>() {
  let resolver!: (valor: T) => void;
  const promessa = new Promise<T>((resolve) => {
    resolver = resolve;
  });
  return { promessa, resolver };
}

describe('desconexão do cliente', () => {
  it('aborta o provedor, ignora resultado tardio e não tenta responder', async () => {
    const iniciou = promessaControlada<void>();
    const abortou = promessaControlada<void>();
    let resolverProvedor:
      | ((resultado: ResultadoInternoProvedorDiagnostico) => void)
      | undefined;
    const provedor = new ProvedorDiagnosticoControlado(
      async (_solicitacao, contexto) => {
        iniciou.resolver();
        contexto.sinal.addEventListener(
          'abort',
          () => abortou.resolver(),
          { once: true },
        );
        return new Promise((resolve) => {
          resolverProvedor = resolve;
        });
      },
    );
    const registro = new RegistroOperacionalFalso();
    const composicao = criarComposicaoBackend({
      autenticador: new AutenticadorRequisicaoFalso(),
      provedor,
      registroOperacional: registro,
    });
    servidor = await iniciarServidorTeste(composicao);
    const corpo = JSON.stringify(solicitacaoValida);

    const requisicao = request(
      `${servidor.urlBase}/v1/diagnosticos/analisar`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(corpo),
          'X-Execution-Id': solicitacaoValida.execucaoId,
          Authorization: 'Teste credencial',
        },
      },
    );
    requisicao.on('error', () => {});
    requisicao.end(corpo);

    await iniciou.promessa;
    requisicao.destroy();
    await abortou.promessa;
    resolverProvedor?.(resultadoInternoValido);
    await new Promise<void>((resolve) => setImmediate(resolve));

    expect(provedor.chamadas).toBe(1);
    expect(registro.eventos).toHaveLength(1);
    expect(registro.eventos[0]).toMatchObject({
      tipo: 'requisicao_cancelada',
    });
    expect(registro.eventos[0]).not.toHaveProperty('statusHttp');
  });
});
