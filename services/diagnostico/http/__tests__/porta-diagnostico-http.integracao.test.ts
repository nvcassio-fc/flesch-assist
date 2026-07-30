import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { criarPortaDiagnosticoHttp } from '../criar-porta-diagnostico-http';
import {
  criarRespostaSucessoTeste,
  criarSolicitacaoTeste,
} from './apoio';

const servidores: Server[] = [];

async function iniciarServidor(
  manipulador: (
    requisicao: IncomingMessage,
    resposta: ServerResponse,
  ) => void,
): Promise<string> {
  const servidor = createServer(manipulador);
  servidores.push(servidor);
  await new Promise<void>((resolve) =>
    servidor.listen(0, '127.0.0.1', resolve),
  );
  const endereco = servidor.address() as AddressInfo;
  return `http://127.0.0.1:${endereco.port}`;
}

function criarCredenciais() {
  return {
    async obterCabecalhos() {
      return { 'X-Test-Credential': 'credencial-ficticia' };
    },
  };
}

afterEach(async () => {
  await Promise.all(
    servidores.splice(0).map(
      (servidor) =>
        new Promise<void>((resolve) => {
          servidor.closeAllConnections?.();
          servidor.close(() => resolve());
        }),
    ),
  );
});

describe('PortaDiagnosticoHttp com backend falso', () => {
  it('realiza o ciclo HTTP completo com contrato V1', async () => {
    let metodo = '';
    let rota = '';
    let credencial = '';
    let identificadorAplicacao = '';
    let execucao = '';
    let corpoRecebido = '';
    const urlBase = await iniciarServidor((requisicao, resposta) => {
      metodo = requisicao.method ?? '';
      rota = requisicao.url ?? '';
      credencial = String(requisicao.headers['x-test-credential'] ?? '');
      identificadorAplicacao = String(
        requisicao.headers['x-flesch-client'] ?? '',
      );
      execucao = String(requisicao.headers['x-execution-id'] ?? '');

      requisicao.setEncoding('utf8');
      requisicao.on('data', (parte: string) => {
        corpoRecebido += parte;
      });
      requisicao.on('end', () => {
        resposta.writeHead(200, { 'Content-Type': 'application/json' });
        resposta.end(JSON.stringify(criarRespostaSucessoTeste()));
      });
    });
    const porta = criarPortaDiagnosticoHttp({
      urlBase,
      provedorCredenciais: criarCredenciais(),
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      { sucesso: true },
    );
    expect(metodo).toBe('POST');
    expect(rota).toBe('/v1/diagnosticos/analisar');
    expect(credencial).toBe('credencial-ficticia');
    expect(identificadorAplicacao).toBe('flesch-assist-mobile');
    expect(execucao).toBe('execucao-teste');
    expect(JSON.parse(corpoRecebido)).toEqual(criarSolicitacaoTeste());
  });

  it('preserva erro V1 devolvido pelo backend falso', async () => {
    const urlBase = await iniciarServidor((_requisicao, resposta) => {
      resposta.writeHead(429, { 'Content-Type': 'application/json' });
      resposta.end(
        JSON.stringify({
          sucesso: false,
          erro: {
            versao: '1.0',
            codigo: 'LIMITE_ATINGIDO',
            mensagem: 'Limite temporário atingido.',
            podeTentarNovamente: false,
          },
        }),
      );
    });
    const porta = criarPortaDiagnosticoHttp({
      urlBase,
      provedorCredenciais: criarCredenciais(),
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: { codigo: 'LIMITE_ATINGIDO' },
      },
    );
  });

  it('converte JSON inválido em resposta inválida', async () => {
    const urlBase = await iniciarServidor((_requisicao, resposta) => {
      resposta.writeHead(200, { 'Content-Type': 'application/json' });
      resposta.end('{');
    });
    const porta = criarPortaDiagnosticoHttp({
      urlBase,
      provedorCredenciais: criarCredenciais(),
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: { codigo: 'RESPOSTA_INVALIDA' },
      },
    );
  });

  it('interrompe backend lento pelo timeout configurado', async () => {
    const urlBase = await iniciarServidor((_requisicao, resposta) => {
      setTimeout(() => {
        if (!resposta.destroyed) {
          resposta.end(JSON.stringify(criarRespostaSucessoTeste()));
        }
      }, 100);
    });
    const porta = criarPortaDiagnosticoHttp({
      urlBase,
      provedorCredenciais: criarCredenciais(),
      timeoutMs: 10,
    });

    await expect(porta.analisar(criarSolicitacaoTeste())).resolves.toMatchObject(
      {
        sucesso: false,
        erro: { codigo: 'TEMPO_LIMITE' },
      },
    );
  });

  it('interrompe backend em andamento por AbortSignal externo', async () => {
    const urlBase = await iniciarServidor(() => undefined);
    const porta = criarPortaDiagnosticoHttp({
      urlBase,
      provedorCredenciais: criarCredenciais(),
      timeoutMs: 1_000,
    });
    const controlador = new AbortController();
    const resultado = porta.analisar(criarSolicitacaoTeste(), {
      sinal: controlador.signal,
    });
    controlador.abort();

    await expect(resultado).resolves.toMatchObject({
      sucesso: false,
      erro: { codigo: 'CANCELADO' },
    });
  });

  it('não repete automaticamente uma resposta 503', async () => {
    let chamadas = 0;
    const urlBase = await iniciarServidor((_requisicao, resposta) => {
      chamadas += 1;
      resposta.writeHead(503, { 'Content-Type': 'text/plain' });
      resposta.end('indisponível');
    });
    const porta = criarPortaDiagnosticoHttp({
      urlBase,
      provedorCredenciais: criarCredenciais(),
    });

    await porta.analisar(criarSolicitacaoTeste());

    expect(chamadas).toBe(1);
  });
});
