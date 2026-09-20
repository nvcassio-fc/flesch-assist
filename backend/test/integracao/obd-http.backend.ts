import {
  INSTRUCOES_FERRAMENTAS_OBD_V1,
  NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1,
  NOMES_FERRAMENTAS_OBD_V1,
  type NomeFerramentaObdV1,
} from '@flesch/contracts/conversa/v1';
import type { Response, ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { criarComposicaoBackend } from '../../src/composicao/composicao-backend';
import { OrquestradorConversacionalOpenAI } from '../../src/infra/conversa/openai/orquestrador-conversacional-openai';
import { AutenticadorRequisicaoFalso } from '../apoio/autenticador-requisicao-falso';
import { ProvedorDiagnosticoControlado } from '../apoio/provedor-diagnostico-controlado';
import { iniciarServidorTeste } from '../apoio/servidor-teste';

const servidores: Awaited<ReturnType<typeof iniciarServidorTeste>>[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(servidores.splice(0).map((servidor) => servidor.encerrar()));
});

const configuracao = {
  modelo: 'modelo-teste', maxOutputTokens: 100, esforcoRaciocinio: 'low' as const,
  segredoSafetyIdentifier: 'segredo-de-testes-com-mais-de-32-bytes',
};

async function criarCenario(nome?: string, argumentos: unknown = {}, concluir?: () => Promise<void>) {
  const requisicoesModelo: ResponseCreateParamsNonStreaming[] = [];
  const orquestrador = new OrquestradorConversacionalOpenAI(configuracao, {
    criar: async (entrada) => {
      requisicoesModelo.push(entrada);
      if (nome && requisicoesModelo.length === 1) {
        return {
          status: 'completed', output_text: '',
          output: [{ type: 'function_call', call_id: 'call-obd-original', name: nome, arguments: JSON.stringify(argumentos), status: 'completed' }],
        } as unknown as Response;
      }
      await concluir?.();
      return { status: 'completed', output: [], output_text: nome ? 'Resposta baseada no resultado local.' : '2 + 2 = 4.' } as unknown as Response;
    },
  });
  const composicao = criarComposicaoBackend({
    autenticador: new AutenticadorRequisicaoFalso(), provedor: new ProvedorDiagnosticoControlado(),
    orquestradorConversacional: orquestrador, segredoChaveRepositorioConversas: configuracao.segredoSafetyIdentifier,
  });
  const servidor = await iniciarServidorTeste(composicao);
  servidores.push(servidor);
  const postar = (adicionais: Record<string, unknown> = {}) => fetch(`${servidor.urlBase}/v1/conversas/responder`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Teste credencial-secreta' },
    body: JSON.stringify({
      versao: '1.0', conversaId: 'conversa-vci', turnoId: 'turno-vci',
      mensagem: nome ? 'Consulte os dados reais do veículo.' : 'Quanto é 2+2?',
      ferramentas: NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1, ...adicionais,
    }),
  });
  return { requisicoesModelo, postar };
}

const resultados: Record<NomeFerramentaObdV1, unknown> = {
  obd_status: { conectado: true, pronto: true, protocolo: 'ISO 15765-4 CAN', pollingAtivo: true, idadeMs: 640, dtcsDisponiveis: true },
  obd_ler_dtcs: {
    conectado: true, pronto: true, capturadoEm: '2026-09-15T12:00:00.000Z',
    confirmados: { estado: 'disponivel', codigos: ['P0301'], limitado: false },
    pendentes: { estado: 'disponivel', codigos: [], limitado: false },
    permanentes: { estado: 'nao_suportado', codigos: [], limitado: false },
  },
  obd_snapshot_dados_atuais: {
    conectado: true, pronto: true, protocolo: 'ISO 15765-4 CAN',
    capturadoEm: '2026-09-15T12:00:00.000Z', idadeMs: 640, desatualizado: false,
    dados: { rpm: 782, temperaturaMotor: 91, stftB1: 3.1 },
    idadesPorPid: { rpm: 640, temperaturaMotor: 640, stftB1: 640 },
    pidsNaoSuportados: ['maf'], pidsIndisponiveis: [],
  },
};

describe('OBD pelo protocolo HTTP com execução no app', () => {
  it.each(NOMES_FERRAMENTAS_OBD_V1)('%s viaja ao app e retorna ao modelo com o call_id preservado', async (nome) => {
    const { postar, requisicoesModelo } = await criarCenario(nome);
    const primeira = await postar();
    expect(primeira.status).toBe(200);
    expect(await primeira.json()).toMatchObject({ sucesso: true, tipo: 'chamar_ferramenta', chamada: { id: 'call-obd-original', nome, argumentos: {} } });
    expect(requisicoesModelo).toHaveLength(1);
    for (const nomeObd of NOMES_FERRAMENTAS_OBD_V1) {
      expect(requisicoesModelo[0].tools).toContainEqual(expect.objectContaining({
        type: 'function', name: nomeObd, strict: true,
        parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
      }));
    }
    expect(requisicoesModelo[0].instructions).toContain(INSTRUCOES_FERRAMENTAS_OBD_V1);
    const segunda = await postar({ resultadoFerramenta: { chamadaId: 'call-obd-original', nome, sucesso: true, conteudo: resultados[nome] } });
    expect(segunda.status).toBe(200);
    expect(await segunda.json()).toMatchObject({ sucesso: true, tipo: 'resposta', mensagem: { texto: 'Resposta baseada no resultado local.' } });
    expect(requisicoesModelo).toHaveLength(2);
    expect(requisicoesModelo[1].input).toContainEqual({
      type: 'function_call_output', call_id: 'call-obd-original', output: JSON.stringify({ sucesso: true, conteudo: resultados[nome] }),
    });
    expect(requisicoesModelo[1].tool_choice).toBe('none');
    expect(requisicoesModelo[1].input).toEqual([
      { role: 'user', content: 'Consulte os dados reais do veículo.' },
      { type: 'function_call', call_id: 'call-obd-original', name: nome, arguments: '{}', status: 'completed' },
      { type: 'function_call_output', call_id: 'call-obd-original', output: JSON.stringify({ sucesso: true, conteudo: resultados[nome] }) },
    ]);
  });

  it('retorna indisponibilidade do VCI ao modelo sem executar comandos no backend', async () => {
    const { postar, requisicoesModelo } = await criarCenario('obd_ler_dtcs');
    await postar();
    const conteudo = { conectado: false, pronto: false, protocolo: null, pollingAtivo: false, idadeMs: null, dtcsDisponiveis: false, texto: 'Conecte o ELM327 / VCI no aplicativo.' };
    const segunda = await postar({ resultadoFerramenta: { chamadaId: 'call-obd-original', nome: 'obd_ler_dtcs', sucesso: false, conteudo } });
    expect(segunda.status).toBe(200);
    expect(requisicoesModelo[1].input).toContainEqual({
      type: 'function_call_output', call_id: 'call-obd-original', output: JSON.stringify({ sucesso: false, conteudo }),
    });
  });

  it('pergunta comum recebe resposta direta mesmo com ferramentas VCI disponíveis', async () => {
    const { postar, requisicoesModelo } = await criarCenario();
    const resposta = await postar();
    expect(await resposta.json()).toMatchObject({ sucesso: true, tipo: 'resposta', mensagem: { texto: '2 + 2 = 4.' } });
    expect(requisicoesModelo).toHaveLength(1);
    expect(requisicoesModelo[0].tool_choice).toBe('auto');
    expect(requisicoesModelo[0].instructions).toContain('Perguntas gerais, cálculos simples e explicações conceituais automotivas não exigem consultar o VCI.');
  });

  it.each([{ comando: '04' }, { comando: 'ATZ' }, { frames: ['7DF02040000000000'] }, { conectar: true }, { mac: '00:11:22:33:44:55' }])('rejeita argumentos OBD fora do contrato: %j', async (argumentos) => {
    const { postar, requisicoesModelo } = await criarCenario('obd_ler_dtcs', argumentos);
    const resposta = await postar();
    expect(resposta.status).toBe(503);
    const corpo = await resposta.json();
    expect(corpo).toMatchObject({ sucesso: false, erro: { codigo: 'SERVICO_INDISPONIVEL' } });
    expect(JSON.stringify(corpo)).not.toContain(JSON.stringify(argumentos));
    expect(requisicoesModelo).toHaveLength(1);
  });

  it.each(['obd_conectar', 'obd_apagar_dtcs', 'obd_enviar_comando', 'mode_04', 'ferramenta_desconhecida'])('não anuncia nem autoriza %s', async (nome) => {
    const { postar, requisicoesModelo } = await criarCenario(nome);
    const resposta = await postar();
    expect(resposta.status).toBe(503);
    expect(requisicoesModelo[0].tools?.some((item) => item.type === 'function' && item.name === nome)).toBe(false);
  });

  it('rejeita capacidade de comando enviada pelo app sem consultar o modelo', async () => {
    const { postar, requisicoesModelo } = await criarCenario();
    const resposta = await postar({ ferramentas: ['obd_enviar_comando'] });
    expect(resposta.status).toBe(422);
    expect(requisicoesModelo).toHaveLength(0);
  });

  it.each([
    { caso: 'conectado sem inicialização', sucesso: false, conteudo: { conectado: true, pronto: false, idadeMs: null, texto: 'Inicialize o ELM327 na tela ELM327 / VCI.' } },
    { caso: 'sem snapshot', sucesso: false, conteudo: { conectado: true, pronto: true, capturadoEm: null, idadeMs: null, desatualizado: true, dados: {}, idadesPorPid: {}, pidsNaoSuportados: [], pidsIndisponiveis: ['rpm'] } },
    { caso: 'PID não suportado', sucesso: true, conteudo: { conectado: true, pronto: true, capturadoEm: '2026-09-15T12:00:00.000Z', idadeMs: 640, desatualizado: false, dados: { rpm: 782 }, idadesPorPid: { rpm: 640 }, pidsNaoSuportados: ['maf'], pidsIndisponiveis: [] } },
    { caso: 'snapshot antigo', sucesso: true, conteudo: { conectado: true, pronto: true, capturadoEm: '2026-09-15T12:00:00.000Z', idadeMs: 90000, desatualizado: true, dados: { rpm: 782 }, idadesPorPid: { rpm: 90000 }, pidsNaoSuportados: [], pidsIndisponiveis: [] } },
  ])('preserva $caso sem estimar valores ou reclassificar o estado', async ({ sucesso, conteudo }) => {
    const { postar, requisicoesModelo } = await criarCenario('obd_snapshot_dados_atuais');
    await postar();
    const resposta = await postar({ resultadoFerramenta: { chamadaId: 'call-obd-original', nome: 'obd_snapshot_dados_atuais', sucesso, conteudo } });
    expect(resposta.status).toBe(200);
    expect(requisicoesModelo[1].input).toContainEqual({
      type: 'function_call_output', call_id: 'call-obd-original', output: JSON.stringify({ sucesso, conteudo }),
    });
  });

  it('repetir um turno pendente preserva a chamada e repetir o resultado não executa nova continuação', async () => {
    const { postar, requisicoesModelo } = await criarCenario('obd_status');
    const primeira = await (await postar()).json();
    const repetida = await (await postar()).json();
    expect(repetida.chamada).toEqual(primeira.chamada);
    expect(requisicoesModelo).toHaveLength(1);
    const resultadoFerramenta = { chamadaId: 'call-obd-original', nome: 'obd_status', sucesso: true, conteudo: resultados.obd_status };
    expect((await postar({ resultadoFerramenta })).status).toBe(200);
    expect((await postar({ resultadoFerramenta })).status).toBe(422);
    expect(requisicoesModelo).toHaveLength(2);
  });

  it('bloqueia duas continuações simultâneas do mesmo resultado', async () => {
    let liberar!: () => void;
    let avisarInicio!: () => void;
    const iniciada = new Promise<void>((resolve) => { avisarInicio = resolve; });
    const pendente = new Promise<void>((resolve) => { liberar = resolve; });
    const { postar, requisicoesModelo } = await criarCenario('obd_status', {}, async () => { avisarInicio(); await pendente; });
    await postar();
    const resultadoFerramenta = { chamadaId: 'call-obd-original', nome: 'obd_status', sucesso: true, conteudo: resultados.obd_status };
    const primeira = postar({ resultadoFerramenta });
    try {
      await iniciada;
      expect((await postar({ resultadoFerramenta })).status).toBe(409);
      expect(requisicoesModelo).toHaveLength(2);
    } finally {
      liberar();
      await primeira;
    }
    expect((await primeira).status).toBe(200);
  });

  it('falha na continuação OBD mantém logs e resposta sanitizados', async () => {
    const dadosSensiveis = {
      Authorization: 'credencial-obd-ficticia', OPENAI_API_KEY: 'chave-obd-ficticia',
      clientSecret: 'efemera-obd-ficticia', conteudo: 'conteudo-veiculo-ficticio',
    };
    const { postar, requisicoesModelo } = await criarCenario('obd_status', {}, async () => {
      throw Object.assign(new Error(JSON.stringify(dadosSensiveis)), { status: 503, body: dadosSensiveis });
    });
    const escrita = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await postar();
    const resultadoFerramenta = { chamadaId: 'call-obd-original', nome: 'obd_status', sucesso: false, conteudo: { texto: dadosSensiveis.conteudo } };
    const resposta = await postar({ resultadoFerramenta });
    expect(resposta.status).toBe(503);
    const corpo = await resposta.text();
    const linhas = escrita.mock.calls.map(([linha]) => String(linha)).join('');
    expect(linhas).toContain('falha_orquestrador_conversa');
    for (const dado of [...Object.keys(dadosSensiveis), ...Object.values(dadosSensiveis)]) {
      expect(linhas).not.toContain(dado);
      expect(corpo).not.toContain(dado);
    }
    expect((await postar({ resultadoFerramenta })).status).toBe(422);
    expect(requisicoesModelo).toHaveLength(2);
  });

  it('rejeita resultado com outro call_id antes da continuação do modelo', async () => {
    const { postar, requisicoesModelo } = await criarCenario('obd_status');
    await postar();
    const resposta = await postar({ resultadoFerramenta: { chamadaId: 'outra-chamada', nome: 'obd_status', sucesso: true, conteudo: resultados.obd_status } });
    expect(resposta.status).toBe(422);
    expect(requisicoesModelo).toHaveLength(1);
  });
});
