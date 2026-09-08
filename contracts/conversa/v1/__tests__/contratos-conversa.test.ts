import { describe, expect, it } from 'vitest';
import { validarSolicitacaoConversaV1, VERSAO_CONTRATO_CONVERSA_V1 } from '../index';

describe('contrato conversacional V1', () => {
  it('aceita somente o contrato conversacional proprio', () => {
    expect(validarSolicitacaoConversaV1({ versao: VERSAO_CONTRATO_CONVERSA_V1, conversaId: 'conversa-1', turnoId: 'turno-1', mensagem: 'Ola' }).valido).toBe(true);
    expect(validarSolicitacaoConversaV1({ versao: VERSAO_CONTRATO_CONVERSA_V1, conversaId: 'conversa-1', turnoId: 'turno-1', mensagem: 'Ola', sessaoId: 'nao-permitido' }).valido).toBe(false);
  });

  it('aceita a negociacao e o resultado de ferramenta no mesmo turno', () => {
    expect(validarSolicitacaoConversaV1({
      versao: VERSAO_CONTRATO_CONVERSA_V1,
      conversaId: 'conversa-1',
      turnoId: 'turno-1',
      mensagem: 'O que tenho na agenda?',
      ferramentas: ['agenda_listar'],
      resultadoFerramenta: {
        chamadaId: 'chamada-1',
        nome: 'agenda_listar',
        sucesso: true,
        conteudo: { texto: 'Sem compromissos.' },
      },
    }).valido).toBe(true);
  });

  it('rejeita listas duplicadas e resultados de ferramenta invalidos', () => {
    expect(validarSolicitacaoConversaV1({
      versao: VERSAO_CONTRATO_CONVERSA_V1,
      conversaId: 'conversa-1',
      turnoId: 'turno-1',
      mensagem: 'Agenda',
      ferramentas: ['agenda_listar', 'agenda_listar'],
    }).valido).toBe(false);
    expect(validarSolicitacaoConversaV1({
      versao: VERSAO_CONTRATO_CONVERSA_V1,
      conversaId: 'conversa-1',
      turnoId: 'turno-1',
      mensagem: 'Agenda',
      resultadoFerramenta: {
        chamadaId: 'chamada-1',
        nome: 'agenda_listar',
        sucesso: 'sim',
        conteudo: {},
      },
    }).valido).toBe(false);
  });
});
