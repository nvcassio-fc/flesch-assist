import { describe, expect, it } from 'vitest';

import {
  FERRAMENTAS_CONVERSACIONAIS_V1,
  NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1,
  NOMES_FERRAMENTAS_OBD_V1,
  NOMES_FERRAMENTAS_RESTAURADAS_V1,
  validarArgumentosFerramentaObdV1,
  validarSolicitacaoConversaV1,
} from '..';

describe('contrato de ferramentas OBD somente leitura', () => {
  it('preserva ferramentas restauradas e anuncia três ferramentas OBD locais', () => {
    expect(NOMES_FERRAMENTAS_RESTAURADAS_V1).toEqual(['agenda_listar', 'data_hora_atual', 'clima_atual']);
    expect(NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1).toEqual([
      ...NOMES_FERRAMENTAS_RESTAURADAS_V1,
      'obd_status', 'obd_ler_dtcs', 'obd_snapshot_dados_atuais',
    ]);
    expect(new Set(FERRAMENTAS_CONVERSACIONAIS_V1.map(({ nome }) => nome)).size).toBe(FERRAMENTAS_CONVERSACIONAIS_V1.length);
  });

  it.each(NOMES_FERRAMENTAS_OBD_V1)('%s aceita somente objeto vazio e não oferece comandos', (nome) => {
    expect(FERRAMENTAS_CONVERSACIONAIS_V1.find((item) => item.nome === nome)?.parametros).toEqual({
      type: 'object', properties: {}, required: [], additionalProperties: false,
    });
    expect(validarArgumentosFerramentaObdV1(nome, {})).toBe(true);
    for (const invalido of [null, undefined, [], '', { comando: '04' }, { comando: 'ATZ' }, { frames: ['7DF02040000000000'] }, { conectar: true }, { endereco: '00:11:22' }]) {
      expect(validarArgumentosFerramentaObdV1(nome, invalido)).toBe(false);
    }
  });

  it('rejeita nomes que impliquem conexão, escrita ou apagamento', () => {
    for (const nome of ['obd_conectar', 'obd_enviar_comando', 'obd_apagar_dtcs', 'agenda_listar']) {
      expect(validarArgumentosFerramentaObdV1(nome, {})).toBe(false);
      expect(NOMES_FERRAMENTAS_OBD_V1).not.toContain(nome);
    }
  });

  it('valida capacidades HTTP completas e retorno compacto de leitura OBD', () => {
    const resultado = validarSolicitacaoConversaV1({
      versao: '1.0', conversaId: 'conversa-vci', turnoId: 'turno-vci', mensagem: 'Como está o motor?',
      ferramentas: NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1,
      resultadoFerramenta: {
        chamadaId: 'chamada-vci', nome: 'obd_snapshot_dados_atuais', sucesso: true,
        conteudo: { conectado: true, pronto: true, capturadoEm: '2026-09-15T12:00:00.000Z', idadeMs: 640, dados: { rpm: 782 } },
      },
    });
    expect(resultado.valido).toBe(true);
  });
});
