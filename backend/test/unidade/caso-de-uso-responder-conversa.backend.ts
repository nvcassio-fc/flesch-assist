import { VERSAO_CONTRATO_CONVERSA_V1 } from '@flesch/contracts/conversa/v1';
import { describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';

import { CasoDeUsoResponderConversa, ErroExecucaoConversaCancelada } from '../../src/aplicacao/conversa/caso-de-uso-responder-conversa';
import { RepositorioConversasMemoria } from '../../src/infra/conversa/repositorio-conversas-memoria';
import { OrquestradorConversacionalFalso } from '../apoio/orquestrador-conversacional-falso';

const base = { versao: VERSAO_CONTRATO_CONVERSA_V1, conversaId: 'conversa-1', turnoId: 'turno-1', mensagem: 'Primeira mensagem' } as const;

function criar(orquestrador = new OrquestradorConversacionalFalso(), opcoes: Partial<{ deadlineMs: number; maxMensagensHistorico: number; maxTokensEntrada: number }> = {}) {
  const repositorio = new RepositorioConversasMemoria();
  return { repositorio, orquestrador, caso: new CasoDeUsoResponderConversa(orquestrador, repositorio, { deadlineMs: opcoes.deadlineMs ?? 100, maxMensagensHistorico: opcoes.maxMensagensHistorico ?? 20, maxTokensEntrada: opcoes.maxTokensEntrada ?? 8000, segredoChaveRepositorio: 'segredo-de-testes-com-mais-de-32-bytes' }) };
}

describe('CasoDeUsoResponderConversa', () => {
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
      expect(registro.mensagem).toBe([
        'Falha com [MASCARADO]',
        'Authorization: Bearer [MASCARADO]',
        'API key provided: [MASCARADO]',
      ].join('\n'));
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
});
