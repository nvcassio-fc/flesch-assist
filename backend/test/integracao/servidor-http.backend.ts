import {
  validarRespostaPortaDiagnosticoV1,
  type RespostaPortaDiagnosticoV1,
} from '@flesch/contracts/diagnostico/v1';
import { afterEach, describe, expect, it } from 'vitest';

import {
  type ComposicaoBackend,
  criarComposicaoBackend,
} from '../../src/composicao/composicao-backend';
import type { ResultadoAutenticacao } from '../../src/http/autenticacao/autenticador-requisicao';
import { AutenticadorRequisicaoFalso } from '../apoio/autenticador-requisicao-falso';
import {
  resultadoInternoValido,
  solicitacaoValida,
} from '../apoio/fixtures-diagnostico';
import { ProvedorDiagnosticoControlado } from '../apoio/provedor-diagnostico-controlado';
import { RegistroOperacionalFalso } from '../apoio/registro-operacional-falso';
import { iniciarServidorTeste } from '../apoio/servidor-teste';

type ServidorTeste = Awaited<ReturnType<typeof iniciarServidorTeste>>;
const servidores: ServidorTeste[] = [];

afterEach(async () => {
  await Promise.all(servidores.splice(0).map((item) => item.encerrar()));
});

function criarCenario(
  opcoes: Readonly<{
    autenticacao?: ResultadoAutenticacao;
    provedor?: ProvedorDiagnosticoControlado;
    deadlineMs?: number;
    registro?: RegistroOperacionalFalso;
  }> = {},
) {
  const autenticador = new AutenticadorRequisicaoFalso(
    opcoes.autenticacao,
  );
  const provedor =
    opcoes.provedor ?? new ProvedorDiagnosticoControlado();
  const registro = opcoes.registro ?? new RegistroOperacionalFalso();
  return {
    autenticador,
    provedor,
    registro,
    composicao: criarComposicaoBackend({
      autenticador,
      provedor,
      deadlineMs: opcoes.deadlineMs,
      registroOperacional: registro,
    }),
  };
}

async function abrir(
  composicao: ComposicaoBackend,
  limite?: number,
) {
  const servidor = await iniciarServidorTeste(composicao, limite);
  servidores.push(servidor);
  return servidor;
}

async function postar(
  urlBase: string,
  corpo: string,
  opcoes: Readonly<{
    execucaoId?: string;
    contentType?: string;
  }> = {},
) {
  return fetch(`${urlBase}/v1/diagnosticos/analisar`, {
    method: 'POST',
    headers: {
      'Content-Type': opcoes.contentType ?? 'application/json',
      ...(opcoes.execucaoId === undefined
        ? {}
        : { 'X-Execution-Id': opcoes.execucaoId }),
      Authorization: 'Teste credencial-secreta',
    },
    body: corpo,
  });
}

async function lerContrato(resposta: Response) {
  return (await resposta.json()) as RespostaPortaDiagnosticoV1;
}

describe('servidor HTTP de diagnóstico', () => {
  it('health confirma a composição sem executar seus componentes', async () => {
    const cenario = criarCenario();
    const servidor = await abrir(cenario.composicao);

    const resposta = await fetch(`${servidor.urlBase}/health`);

    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({
      status: 'ok',
      servico: 'flesch-assist-backend',
    });
    expect(resposta.headers.get('x-correlation-id')).toBe(
      'correlacao-teste',
    );
    expect(resposta.headers.get('x-request-id')).toBe('request-teste');
    expect(cenario.autenticador.chamadas).toBe(0);
    expect(cenario.provedor.chamadas).toBe(0);
  });

  it('health retorna 503 para composição incompleta sem executar chamadas', async () => {
    const cenario = criarCenario();
    const incompleta = {
      ...cenario.composicao,
      autenticador: {},
    } as unknown as ComposicaoBackend;
    const servidor = await abrir(incompleta);

    const resposta = await fetch(`${servidor.urlBase}/ready`);

    expect(resposta.status).toBe(503);
    expect(await resposta.json()).toMatchObject({
      status: 'indisponivel',
    });
    expect(cenario.provedor.chamadas).toBe(0);
  });

  it('executa o fluxo completo e devolve contrato canônico válido', async () => {
    const cenario = criarCenario();
    const servidor = await abrir(cenario.composicao);

    const resposta = await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoValida),
      { execucaoId: solicitacaoValida.execucaoId },
    );
    const contrato = await lerContrato(resposta);

    expect(resposta.status).toBe(200);
    expect(resposta.headers.get('x-correlation-id')).toBe(
      'correlacao-teste',
    );
    expect(validarRespostaPortaDiagnosticoV1(contrato).valido).toBe(
      true,
    );
    expect(contrato.sucesso).toBe(true);
    expect(cenario.autenticador.chamadas).toBe(1);
    expect(cenario.provedor.chamadas).toBe(1);
  });

  it('autentica antes de interpretar JSON', async () => {
    const cenario = criarCenario({
      autenticacao: {
        autenticado: false,
        motivo: 'credencial_invalida',
      },
    });
    const servidor = await abrir(cenario.composicao);

    const resposta = await postar(servidor.urlBase, '{invalido', {
      execucaoId: solicitacaoValida.execucaoId,
    });

    expect(resposta.status).toBe(401);
    expect(cenario.autenticador.chamadas).toBe(1);
    expect(cenario.provedor.chamadas).toBe(0);
  });

  it.each([
    ['credencial_ausente', 401],
    ['credencial_invalida', 401],
    ['acesso_proibido', 403],
    ['servico_indisponivel', 503],
  ] as const)('mapeia autenticação %s para HTTP %s', async (motivo, status) => {
    const cenario = criarCenario({
      autenticacao: { autenticado: false, motivo },
    });
    const servidor = await abrir(cenario.composicao);

    const resposta = await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoValida),
      { execucaoId: solicitacaoValida.execucaoId },
    );
    const contrato = await lerContrato(resposta);

    expect(resposta.status).toBe(status);
    expect(contrato.sucesso).toBe(false);
    if (!contrato.sucesso) {
      expect(contrato.erro.codigo).toBe('SERVICO_INDISPONIVEL');
    }
    expect(cenario.provedor.chamadas).toBe(0);
  });

  it('rejeita JSON inválido e contrato semanticamente inválido', async () => {
    const cenario = criarCenario();
    const servidor = await abrir(cenario.composicao);

    const jsonInvalido = await postar(servidor.urlBase, '{invalido', {
      execucaoId: solicitacaoValida.execucaoId,
    });
    const contratoInvalido = await postar(
      servidor.urlBase,
      JSON.stringify({ versao: '1.0' }),
      { execucaoId: solicitacaoValida.execucaoId },
    );

    expect(jsonInvalido.status).toBe(400);
    expect(contratoInvalido.status).toBe(422);
    expect(cenario.provedor.chamadas).toBe(0);
  });

  it('confere X-Execution-Id antes de chamar o provedor', async () => {
    const cenario = criarCenario();
    const servidor = await abrir(cenario.composicao);

    const ausente = await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoValida),
    );
    const divergente = await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoValida),
      { execucaoId: 'outra-execucao' },
    );

    expect(ausente.status).toBe(400);
    expect(divergente.status).toBe(400);
    expect(cenario.provedor.chamadas).toBe(0);
  });

  it('rejeita tipo de conteúdo e corpo excessivo no transporte', async () => {
    const cenario = criarCenario();
    const servidor = await abrir(cenario.composicao, 100);

    const tipoInvalido = await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoValida),
      {
        execucaoId: solicitacaoValida.execucaoId,
        contentType: 'text/plain',
      },
    );
    const excessivo = await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoValida),
      { execucaoId: solicitacaoValida.execucaoId },
    );

    expect(tipoInvalido.status).toBe(415);
    expect(excessivo.status).toBe(413);
    expect(cenario.autenticador.chamadas).toBe(0);
    expect(cenario.provedor.chamadas).toBe(0);
  });

  it.each([
    ['limite_atingido', 429, 'LIMITE_ATINGIDO'],
    ['servico_indisponivel', 503, 'SERVICO_INDISPONIVEL'],
    ['resposta_invalida', 502, 'RESPOSTA_INVALIDA'],
    ['erro_interno', 500, 'ERRO_INTERNO'],
  ] as const)(
    'mapeia falha interna %s sem retry',
    async (falha, status, codigo) => {
      const provedor = new ProvedorDiagnosticoControlado(async () => ({
        tipo: 'falha',
        falha,
        recuperavel: true,
      }));
      const cenario = criarCenario({ provedor });
      const servidor = await abrir(cenario.composicao);

      const resposta = await postar(
        servidor.urlBase,
        JSON.stringify(solicitacaoValida),
        { execucaoId: solicitacaoValida.execucaoId },
      );
      const contrato = await lerContrato(resposta);

      expect(resposta.status).toBe(status);
      expect(contrato.sucesso).toBe(false);
      if (!contrato.sucesso) {
        expect(contrato.erro.codigo).toBe(codigo);
      }
      expect(provedor.chamadas).toBe(1);
    },
  );

  it('deadline produz HTTP 504 e TEMPO_LIMITE', async () => {
    const provedor = new ProvedorDiagnosticoControlado(
      async () => new Promise(() => {}),
    );
    const cenario = criarCenario({ provedor, deadlineMs: 20 });
    const servidor = await abrir(cenario.composicao);

    const resposta = await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoValida),
      { execucaoId: solicitacaoValida.execucaoId },
    );
    const contrato = await lerContrato(resposta);

    expect(resposta.status).toBe(504);
    expect(contrato.sucesso).toBe(false);
    if (!contrato.sucesso) {
      expect(contrato.erro.codigo).toBe('TEMPO_LIMITE');
    }
    expect(provedor.chamadas).toBe(1);
  });

  it('registra somente metadados operacionais seguros', async () => {
    const registro = new RegistroOperacionalFalso();
    const cenario = criarCenario({ registro });
    const servidor = await abrir(cenario.composicao);
    const solicitacaoSensivel = {
      ...solicitacaoValida,
      sessaoId: 'sessao-secreta-123',
      execucaoId: 'execucao-secreta-456',
      pergunta: 'conteudo-super-secreto-do-usuario',
    };

    await postar(
      servidor.urlBase,
      JSON.stringify(solicitacaoSensivel),
      { execucaoId: solicitacaoSensivel.execucaoId },
    );
    const serializado = JSON.stringify(registro.eventos);

    expect(serializado).not.toContain('conteudo-super-secreto');
    expect(serializado).not.toContain('sessao-secreta');
    expect(serializado).not.toContain('execucao-secreta');
    expect(serializado).not.toContain('credencial-secreta');
    expect(registro.eventos).toHaveLength(1);
    expect(registro.eventos[0]).toMatchObject({
      tipo: 'requisicao_concluida',
      statusHttp: 200,
      idCorrelacao: 'correlacao-teste',
    });
  });

  it('provedor falso não ecoa o conteúdo da pergunta', async () => {
    const cenario = criarCenario({
      provedor: new ProvedorDiagnosticoControlado(async () =>
        resultadoInternoValido,
      ),
    });
    const servidor = await abrir(cenario.composicao);
    const resposta = await postar(
      servidor.urlBase,
      JSON.stringify({
        ...solicitacaoValida,
        pergunta: 'segredo que não pode voltar na resposta',
      }),
      { execucaoId: solicitacaoValida.execucaoId },
    );

    expect(await resposta.text()).not.toContain(
      'segredo que não pode voltar',
    );
  });
});
