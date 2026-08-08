import { describe, expect, it } from 'vitest';
import { validarSolicitacaoConversaV1, VERSAO_CONTRATO_CONVERSA_V1 } from '../index';

describe('contrato conversacional V1', () => {
  it('aceita somente o contrato conversacional proprio', () => {
    expect(validarSolicitacaoConversaV1({ versao: VERSAO_CONTRATO_CONVERSA_V1, conversaId: 'conversa-1', turnoId: 'turno-1', mensagem: 'Ola' }).valido).toBe(true);
    expect(validarSolicitacaoConversaV1({ versao: VERSAO_CONTRATO_CONVERSA_V1, conversaId: 'conversa-1', turnoId: 'turno-1', mensagem: 'Ola', sessaoId: 'nao-permitido' }).valido).toBe(false);
  });
});
