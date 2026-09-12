import { VERSAO_CONTRATO_CONVERSA_V1, type RespostaConversaV1 } from '@flesch/contracts/conversa/v1';
import { afterEach, describe, expect, it } from 'vitest';

import { criarComposicaoBackend } from '../../src/composicao/composicao-backend';
import { ProvedorDiagnosticoControlado } from '../apoio/provedor-diagnostico-controlado';
import { AutenticadorRequisicaoFalso } from '../apoio/autenticador-requisicao-falso';
import { OrquestradorConversacionalFalso } from '../apoio/orquestrador-conversacional-falso';
import { iniciarServidorTeste } from '../apoio/servidor-teste';

const servidores: Awaited<ReturnType<typeof iniciarServidorTeste>>[] = [];
afterEach(async () => Promise.all(servidores.splice(0).map((item) => item.encerrar())));

async function criarServidor(orquestrador?: OrquestradorConversacionalFalso) {
  const composicao = criarComposicaoBackend({
    autenticador: new AutenticadorRequisicaoFalso(),
    provedor: new ProvedorDiagnosticoControlado(),
    orquestradorConversacional: orquestrador ?? new OrquestradorConversacionalFalso(),
    segredoChaveRepositorioConversas: 'segredo-de-testes-com-mais-de-32-bytes',
  });
  const servidor = await iniciarServidorTeste(composicao);
  servidores.push(servidor);
  return { servidor, composicao };
}

async function postar(
  url: string,
  turnoId = 'turno-1',
  mensagem = 'Ola',
  adicionais: Record<string, unknown> = {},
) {
  return fetch(`${url}/v1/conversas/responder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Teste credencial-secreta' },
    body: JSON.stringify({ versao: VERSAO_CONTRATO_CONVERSA_V1, conversaId: 'conversa-1', turnoId, mensagem, ...adicionais }),
  });
}

describe('rota conversacional paralela', () => {
  it('faz ida e volta de uma ferramenta local antes da resposta final', async () => {
    const orquestrador = new OrquestradorConversacionalFalso(async () => ({
      chamada: { id: 'chamada-1', nome: 'agenda_listar', argumentos: { periodo: 'semana passada' } },
      concluir: async (resultado) => ({
        texto: `Resultado recebido: ${String(resultado.sucesso)}`,
      }),
    }));
    const { servidor } = await criarServidor(orquestrador);
    const primeira = await postar(
      servidor.urlBase,
      'turno-agenda',
      'O que tive na agenda na semana passada?',
      { ferramentas: ['agenda_listar'] },
    );
    expect(primeira.status).toBe(200);
    const chamada = await primeira.json() as RespostaConversaV1;
    expect(chamada).toMatchObject({
      sucesso: true,
      tipo: 'chamar_ferramenta',
      chamada: { id: 'chamada-1', nome: 'agenda_listar', argumentos: { periodo: 'semana passada' } },
    });

    const segunda = await postar(
      servidor.urlBase,
      'turno-agenda',
      'O que tive na agenda na semana passada?',
      {
        ferramentas: ['agenda_listar'],
        resultadoFerramenta: {
          chamadaId: 'chamada-1',
          nome: 'agenda_listar',
          sucesso: true,
          conteudo: { texto: 'Sem compromissos hoje.' },
        },
      },
    );
    expect(segunda.status).toBe(200);
    await expect(segunda.json()).resolves.toMatchObject({
      sucesso: true,
      tipo: 'resposta',
      mensagem: { texto: 'Resultado recebido: true' },
    });
  });

  it('responde diretamente e mantem contexto entre requisicoes autenticadas', async () => {
    const orquestrador = new OrquestradorConversacionalFalso();
    const { servidor } = await criarServidor(orquestrador);
    const primeira = await postar(servidor.urlBase);
    const segunda = await postar(servidor.urlBase, 'turno-2', 'Continue');
    expect(primeira.status).toBe(200);
    expect(segunda.status).toBe(200);
    const corpo = await segunda.json() as RespostaConversaV1;
    expect(corpo.sucesso).toBe(true);
    expect(orquestrador.entradas[1]?.mensagens).toHaveLength(3);
  });

  it('permanece fechada quando o orquestrador nao foi configurado', async () => {
    const composicao = criarComposicaoBackend({ autenticador: new AutenticadorRequisicaoFalso(), provedor: new ProvedorDiagnosticoControlado() });
    const servidor = await iniciarServidorTeste(composicao); servidores.push(servidor);
    const resposta = await postar(servidor.urlBase);
    expect(resposta.status).toBe(503);
  });

  it('nao interpreta o contrato antes de autenticar', async () => {
    const composicao = criarComposicaoBackend({
      autenticador: new AutenticadorRequisicaoFalso({ autenticado: false, motivo: 'credencial_invalida' }),
      provedor: new ProvedorDiagnosticoControlado(),
      orquestradorConversacional: new OrquestradorConversacionalFalso(),
    });
    const servidor = await iniciarServidorTeste(composicao); servidores.push(servidor);
    const resposta = await fetch(`${servidor.urlBase}/v1/conversas/responder`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{invalido' });
    expect(resposta.status).toBe(401);
  });
});
