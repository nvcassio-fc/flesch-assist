import {
  NOMES_FERRAMENTAS_RESTAURADAS_V1,
  VERSAO_CONTRATO_CONVERSA_V1,
  type ResultadoFerramentaConversaV1,
} from '@flesch/contracts/conversa/v1';
import { describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { APIError } from 'openai';

import { CasoDeUsoResponderConversa, ErroExecucaoConversaCancelada } from '../../src/aplicacao/conversa/caso-de-uso-responder-conversa';
import { RepositorioConversasMemoria } from '../../src/infra/conversa/repositorio-conversas-memoria';
import { OrquestradorConversacionalFalso } from '../apoio/orquestrador-conversacional-falso';

const base = { versao: VERSAO_CONTRATO_CONVERSA_V1, conversaId: 'conversa-1', turnoId: 'turno-1', mensagem: 'Primeira mensagem' } as const;

function criar(orquestrador = new OrquestradorConversacionalFalso(), opcoes: Partial<{ deadlineMs: number; maxMensagensHistorico: number; maxTokensEntrada: number }> = {}) {
  const repositorio = new RepositorioConversasMemoria();
  return { repositorio, orquestrador, caso: new CasoDeUsoResponderConversa(orquestrador, repositorio, { deadlineMs: opcoes.deadlineMs ?? 100, maxMensagensHistorico: opcoes.maxMensagensHistorico ?? 20, maxTokensEntrada: opcoes.maxTokensEntrada ?? 8000, segredoChaveRepositorio: 'segredo-de-testes-com-mais-de-32-bytes' }) };
}

describe('CasoDeUsoResponderConversa', () => {
  it('responde pergunta comum sem solicitar ferramenta', async () => {
    const cenario = criar();
    const resposta = await cenario.caso.executar(
      {
        ...base,
        mensagem: 'Quanto é 15% de 300?',
        ferramentas: NOMES_FERRAMENTAS_RESTAURADAS_V1,
      },
      { clienteId: 'cliente-1', idCorrelacao: 'corr-1' },
    );

    expect(resposta).toMatchObject({ sucesso: true, tipo: 'resposta' });
    expect(cenario.orquestrador.entradas).toHaveLength(1);
    expect(cenario.orquestrador.entradas[0].ferramentas.map(({ nome }) => nome)).toEqual(
      NOMES_FERRAMENTAS_RESTAURADAS_V1,
    );
  });

  it.each([
    ['agenda_listar', 'O que tenho na agenda hoje?'],
    ['clima_atual', 'Qual é a temperatura agora?'],
  ])('solicita %s e usa o resultado para gerar uma única resposta final', async (nome, mensagem) => {
    let resultadoRecebido: ResultadoFerramentaConversaV1 | undefined;
    const orquestrador = new OrquestradorConversacionalFalso(async () => ({
      chamada: { id: 'chamada-1', nome, argumentos: {} },
      concluir: async (resultado) => {
        resultadoRecebido = resultado;
        return { texto: `Resposta final para ${nome}.` };
      },
    }));
    const cenario = criar(orquestrador);
    const solicitacao = {
      ...base,
      mensagem,
      ferramentas: NOMES_FERRAMENTAS_RESTAURADAS_V1,
    };

    const primeira = await cenario.caso.executar(solicitacao, {
      clienteId: 'cliente-1',
      idCorrelacao: 'corr-1',
    });
    expect(primeira).toMatchObject({
      sucesso: true,
      tipo: 'chamar_ferramenta',
      chamada: { nome },
    });
    expect('mensagem' in primeira).toBe(false);

    const segunda = await cenario.caso.executar(
      {
        ...solicitacao,
        resultadoFerramenta: {
          chamadaId: 'chamada-1',
          nome,
          sucesso: true,
          conteudo: { texto: 'Resultado local atual.' },
        },
      },
      { clienteId: 'cliente-1', idCorrelacao: 'corr-2' },
    );

    expect(resultadoRecebido).toMatchObject({
      chamadaId: 'chamada-1',
      nome,
      sucesso: true,
    });
    expect(segunda).toMatchObject({
      sucesso: true,
      tipo: 'resposta',
      mensagem: { texto: `Resposta final para ${nome}.` },
    });
    expect(cenario.repositorio.obter(
      createHmac('sha256', 'segredo-de-testes-com-mais-de-32-bytes')
        .update('cliente-1\u0000conversa-1')
        .digest('hex'),
    ).mensagens).toHaveLength(2);
  });

  it('devolve falha de ferramenta ao modelo sem derrubar a conversa', async () => {
    let sucessoRecebido: boolean | undefined;
    const orquestrador = new OrquestradorConversacionalFalso(async () => ({
      chamada: { id: 'chamada-1', nome: 'clima_atual', argumentos: {} },
      concluir: async (resultado) => {
        sucessoRecebido = resultado.sucesso;
        return { texto: 'Não consegui consultar o clima porque a permissão foi negada.' };
      },
    }));
    const cenario = criar(orquestrador);
    const solicitacao = {
      ...base,
      ferramentas: NOMES_FERRAMENTAS_RESTAURADAS_V1,
    };
    await cenario.caso.executar(solicitacao, {
      clienteId: 'cliente-1',
      idCorrelacao: 'corr-1',
    });
    const resposta = await cenario.caso.executar(
      {
        ...solicitacao,
        resultadoFerramenta: {
          chamadaId: 'chamada-1',
          nome: 'clima_atual',
          sucesso: false,
          conteudo: { texto: 'Permissão negada.' },
        },
      },
      { clienteId: 'cliente-1', idCorrelacao: 'corr-2' },
    );

    expect(sucessoRecebido).toBe(false);
    expect(resposta).toMatchObject({ sucesso: true, tipo: 'resposta' });
  });

  it('rejeita ferramenta não autorizada antes de chamar o orquestrador', async () => {
    const cenario = criar();
    const resposta = await cenario.caso.executar(
      { ...base, ferramentas: ['contatos_listar'] },
      { clienteId: 'cliente-1', idCorrelacao: 'corr-1' },
    );

    expect(resposta).toMatchObject({
      sucesso: false,
      erro: { codigo: 'REQUISICAO_INVALIDA' },
    });
    expect(cenario.orquestrador.entradas).toHaveLength(0);
  });

  it('rejeita uma chamada não autorizada produzida pelo orquestrador', async () => {
    const orquestrador = new OrquestradorConversacionalFalso(async () => ({
      chamada: { id: 'chamada-1', nome: 'contatos_listar', argumentos: {} },
      concluir: async () => ({ texto: 'Não deveria concluir.' }),
    }));
    const cenario = criar(orquestrador);
    const resposta = await cenario.caso.executar(
      { ...base, ferramentas: NOMES_FERRAMENTAS_RESTAURADAS_V1 },
      { clienteId: 'cliente-1', idCorrelacao: 'corr-1' },
    );

    expect(resposta).toMatchObject({
      sucesso: false,
      erro: { codigo: 'SERVICO_INDISPONIVEL' },
    });
  });

  it('mantem contexto multi-turno e salva apenas pares concluidos', async () => {
    const cenario = criar();
    await cenario.caso.executar(base, { clienteId: 'cliente-1', idCorrelacao: 'corr-1' });
    await cenario.caso.executar({ ...base, turnoId: 'turno-2', mensagem: 'Segunda mensagem' }, { clienteId: 'cliente-1', idCorrelacao: 'corr-2' });
    expect(cenario.orquestrador.entradas[1]?.mensagens).toEqual([
      { papel: 'usuario', texto: 'Primeira mensagem' },
      { papel: 'assistente', texto: 'Resposta falsa segura.' },
      { papel: 'usuario', texto: 'Segunda mensagem' },
    ]);
  });

  it('limita o historico por quantidade de mensagens', async () => {
    const cenario = criar(undefined, { maxMensagensHistorico: 3 });
    await cenario.caso.executar(base, { clienteId: 'cliente-1', idCorrelacao: 'corr-1' });
    await cenario.caso.executar({ ...base, turnoId: 'turno-2', mensagem: 'Segunda' }, { clienteId: 'cliente-1', idCorrelacao: 'corr-2' });
    expect(cenario.orquestrador.entradas[1]?.mensagens).toHaveLength(3);
    expect(cenario.orquestrador.entradas[1]?.mensagens.at(-1)?.texto).toBe('Segunda');
  });

  it('recusa mensagem maior que o limite de tokens sem chamar o provedor', async () => {
    const cenario = criar(undefined, { maxTokensEntrada: 2 });
    const resposta = await cenario.caso.executar(base, { clienteId: 'cliente-1', idCorrelacao: 'corr-1' });
    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) expect(resposta.erro.codigo).toBe('HISTORICO_EXCEDIDO');
    expect(cenario.orquestrador.entradas).toHaveLength(0);
  });

  it('aplica timeout e descarta resposta tardia', async () => {
    let resolver!: (valor: { texto: string }) => void;
    const orquestrador = new OrquestradorConversacionalFalso(() => new Promise((resolve) => { resolver = resolve; }));
    const cenario = criar(orquestrador, { deadlineMs: 5 });
    const resposta = await cenario.caso.executar(base, { clienteId: 'cliente-1', idCorrelacao: 'corr-1' });
    expect(resposta.sucesso).toBe(false);
    if (!resposta.sucesso) expect(resposta.erro.codigo).toBe('TEMPO_LIMITE');
    resolver({ texto: 'tardia' });
    await Promise.resolve();
    const chave = createHmac('sha256', 'segredo-de-testes-com-mais-de-32-bytes')
      .update('cliente-1\u0000conversa-1').digest('hex');
    expect(cenario.repositorio.obter(chave).mensagens).toHaveLength(0);
  });

  it('propaga cancelamento e nao persiste o turno', async () => {
    const orquestrador = new OrquestradorConversacionalFalso(({ sinal }) => new Promise((_, reject) => sinal.addEventListener('abort', () => reject(new DOMException('cancelada', 'AbortError')), { once: true })));
    const cenario = criar(orquestrador);
    const controlador = new AbortController();
    const promessa = cenario.caso.executar(base, { clienteId: 'cliente-1', idCorrelacao: 'corr-1', sinal: controlador.signal });
    controlador.abort();
    await expect(promessa).rejects.toBeInstanceOf(ErroExecucaoConversaCancelada);
    const chave = createHmac('sha256', 'segredo-de-testes-com-mais-de-32-bytes')
      .update('cliente-1\u0000conversa-1').digest('hex');
    expect(cenario.repositorio.obter(chave).mensagens).toHaveLength(0);
  });

  it('registra falha segura do orquestrador e preserva a resposta generica', async () => {
    const falha = Object.assign(
      new Error([
        'Falha com sk-exemplo-nao-real',
        'Authorization: Bearer token-bearer-nao-real',
        'API key provided: chave-api-nao-real',
      ].join('\n')),
      {
        status: 401,
        code: 'invalid_api_key',
        type: 'invalid_request_error',
        request_id: 'req-teste-1',
        stack: 'stack-nao-deve-ser-registrado',
        headers: { authorization: 'Bearer cabecalho-nao-deve-ser-registrado' },
        body: { mensagem: 'corpo-nao-deve-ser-registrado' },
      },
    );
    const cenario = criar(new OrquestradorConversacionalFalso(async () => { throw falha; }));
    const escrita = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    try {
      const resposta = await cenario.caso.executar(base, { clienteId: 'cliente-1', idCorrelacao: 'corr-log-1' });
      expect(resposta).toEqual({
        sucesso: false,
        versao: VERSAO_CONTRATO_CONVERSA_V1,
        erro: {
          codigo: 'SERVICO_INDISPONIVEL',
          mensagem: 'O servico conversacional nao esta disponivel agora.',
          podeTentarNovamente: true,
          idCorrelacao: 'corr-log-1',
        },
      });

      expect(escrita).toHaveBeenCalledOnce();
      const linha = String(escrita.mock.calls[0]?.[0]);
      const registro = JSON.parse(linha) as Record<string, unknown>;
      expect(registro).toMatchObject({
        nivel: 'error',
        evento: 'falha_orquestrador_conversa',
        servico: 'flesch-assist-backend',
        idCorrelacao: 'corr-log-1',
        nomeExcecao: 'Error',
        statusHttp: 401,
        code: 'invalid_api_key',
        type: 'invalid_request_error',
        requestId: 'req-teste-1',
      });
      expect(Number.isNaN(Date.parse(String(registro.timestamp)))).toBe(false);
      expect(registro.mensagem).toBe('Falha do orquestrador conversacional. Detalhes omitidos.');
      expect(linha).not.toContain('sk-exemplo-nao-real');
      expect(linha).not.toContain('token-bearer-nao-real');
      expect(linha).not.toContain('chave-api-nao-real');
      expect(linha).not.toContain('stack-nao-deve-ser-registrado');
      expect(linha).not.toContain('cabecalho-nao-deve-ser-registrado');
      expect(linha).not.toContain('corpo-nao-deve-ser-registrado');
    } finally {
      escrita.mockRestore();
    }
  });

  it('registra falha segura ao concluir ferramenta e remove o turno pendente', async () => {
    const falha = Object.assign(
      new Error([
        'Falha de continuacao com sk-continuacao-nao-real',
        'Authorization: Bearer token-continuacao-nao-real',
      ].join('\n')),
      {
        status: 503,
        request_id: 'req-continuacao-1',
        body: { conteudo: 'corpo-continuacao-nao-deve-ser-registrado' },
      },
    );
    const concluir = vi.fn(async () => { throw falha; });
    const orquestrador = new OrquestradorConversacionalFalso(async () => ({
      chamada: { id: 'chamada-log-1', nome: 'clima_atual', argumentos: {} },
      concluir,
    }));
    const cenario = criar(orquestrador);
    const solicitacao = {
      ...base,
      ferramentas: NOMES_FERRAMENTAS_RESTAURADAS_V1,
    };
    const escrita = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    try {
      const primeira = await cenario.caso.executar(solicitacao, {
        clienteId: 'cliente-1',
        idCorrelacao: 'corr-chamada-1',
      });
      expect(primeira).toMatchObject({ sucesso: true, tipo: 'chamar_ferramenta' });
      expect(escrita).not.toHaveBeenCalled();

      const continuacao = {
        ...solicitacao,
        resultadoFerramenta: {
          chamadaId: 'chamada-log-1',
          nome: 'clima_atual',
          sucesso: true,
          conteudo: { texto: 'resultado-local-nao-deve-ser-registrado' },
        },
      };
      const resposta = await cenario.caso.executar(continuacao, {
        clienteId: 'cliente-1',
        idCorrelacao: 'corr-continuacao-1',
      });
      expect(resposta).toMatchObject({
        sucesso: false,
        erro: {
          codigo: 'SERVICO_INDISPONIVEL',
          mensagem: 'O servico conversacional nao esta disponivel agora.',
          idCorrelacao: 'corr-continuacao-1',
        },
      });
      expect(concluir).toHaveBeenCalledOnce();
      expect(escrita).toHaveBeenCalledOnce();
      const linha = String(escrita.mock.calls[0]?.[0]);
      const registro = JSON.parse(linha) as Record<string, unknown>;
      expect(registro).toMatchObject({
        evento: 'falha_orquestrador_conversa',
        idCorrelacao: 'corr-continuacao-1',
        statusHttp: 503,
        requestId: 'req-continuacao-1',
        mensagem: 'Falha do orquestrador conversacional. Detalhes omitidos.',
      });
      for (const dado of [
        'sk-continuacao-nao-real',
        'token-continuacao-nao-real',
        'corpo-continuacao-nao-deve-ser-registrado',
        'resultado-local-nao-deve-ser-registrado',
      ]) {
        expect(linha).not.toContain(dado);
        expect(JSON.stringify(resposta)).not.toContain(dado);
      }

      const repeticao = await cenario.caso.executar(continuacao, {
        clienteId: 'cliente-1',
        idCorrelacao: 'corr-repeticao-1',
      });
      expect(repeticao).toMatchObject({
        sucesso: false,
        erro: { codigo: 'REQUISICAO_INVALIDA' },
      });
      expect(concluir).toHaveBeenCalledOnce();
      expect(escrita).toHaveBeenCalledOnce();
      const chave = createHmac('sha256', 'segredo-de-testes-com-mais-de-32-bytes')
        .update('cliente-1\u0000conversa-1').digest('hex');
      expect(cenario.repositorio.obter(chave).mensagens).toHaveLength(0);
    } finally {
      escrita.mockRestore();
    }
  });

  it.each([
    ['mensagem', false],
    ['corpo', false],
    ['mensagem', true],
    ['corpo', true],
  ] as const)('omite dados embutidos na %s do SDK, continuacao=%s', async (formato, continuacao) => {
    const dadosSensiveis = {
      Authorization: 'credencial-autenticacao-ficticia',
      OPENAI_API_KEY: 'chave-permanente-ficticia',
      clientSecret: 'credencial-efemera-ficticia',
      conteudo: 'agenda-local-privada-ficticia',
    };
    const falha = new APIError(
      400,
      formato === 'mensagem' ? { message: JSON.stringify(dadosSensiveis) } : dadosSensiveis,
      undefined,
      new Headers(),
    );
    expect(falha.message).toContain(dadosSensiveis.clientSecret);
    const orquestrador = new OrquestradorConversacionalFalso(async () => {
      if (!continuacao) throw falha;
      return {
        chamada: { id: 'chamada-segura-1', nome: 'agenda_listar', argumentos: {} },
        concluir: async () => { throw falha; },
      };
    });
    const cenario = criar(orquestrador);
    const solicitacao = { ...base, ferramentas: NOMES_FERRAMENTAS_RESTAURADAS_V1 };
    const contexto = { clienteId: 'cliente-1', idCorrelacao: 'corr-dados-sensiveis' };
    const escrita = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    try {
      let resposta = await cenario.caso.executar(solicitacao, contexto);
      if (continuacao) {
        expect(resposta).toMatchObject({ sucesso: true, tipo: 'chamar_ferramenta' });
        resposta = await cenario.caso.executar({
          ...solicitacao,
          resultadoFerramenta: {
            chamadaId: 'chamada-segura-1', nome: 'agenda_listar', sucesso: true,
            conteudo: { texto: dadosSensiveis.conteudo },
          },
        }, contexto);
      }
      expect(resposta).toMatchObject({ sucesso: false, erro: { codigo: 'SERVICO_INDISPONIVEL' } });
      expect(escrita).toHaveBeenCalledOnce();
      const linha = String(escrita.mock.calls[0]?.[0]);
      expect(JSON.parse(linha)).toMatchObject({
        evento: 'falha_orquestrador_conversa', statusHttp: 400,
        mensagem: 'Falha do orquestrador conversacional. Detalhes omitidos.',
      });
      for (const dado of [...Object.keys(dadosSensiveis), ...Object.values(dadosSensiveis)]) {
        expect(linha).not.toContain(dado);
        expect(JSON.stringify(resposta)).not.toContain(dado);
      }
    } finally {
      escrita.mockRestore();
    }
  });
});
