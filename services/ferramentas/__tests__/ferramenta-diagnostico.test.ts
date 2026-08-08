import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-calendar', () => ({}));

import type {
  RespostaPortaDiagnosticoV1,
  ResultadoDiagnosticoV1,
  SolicitacaoDiagnosticoV1,
} from '../../../contracts/diagnostico/v1';
import type { PortaDiagnostico } from '../../../types/diagnostico/porta-diagnostico';
import { criarContextoGlobal } from '../../../types/ferramentas/contexto-global';
import { criarSistemaDeFerramentas } from '../composicao';
import { criarFerramentaDiagnostico } from '../ferramenta-diagnostico';

const resultadoValido: ResultadoDiagnosticoV1 = {
  versao: '1.0',
  estado: 'triagem',
  resumo: 'Ha causas possiveis que precisam ser verificadas.',
  sintomas: ['Falha durante a aceleracao'],
  hipoteses: [
    {
      titulo: 'Falha de ignicao',
      explicacao: 'O sistema de ignicao pode apresentar falha intermitente.',
      nivelConfianca: 'medio',
    },
  ],
  perguntasComplementares: [],
  verificacoesSeguras: [],
  alertas: [],
  textoFalado: 'Mostrei as possibilidades e os proximos passos na tela.',
};

class PortaControlada implements PortaDiagnostico {
  readonly chamadas: Array<{
    solicitacao: SolicitacaoDiagnosticoV1;
    sinal?: AbortSignal;
  }> = [];

  constructor(
    private readonly resposta: RespostaPortaDiagnosticoV1 = {
      sucesso: true,
      resultado: resultadoValido,
    },
  ) {}

  async analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    opcoes?: Readonly<{ sinal?: AbortSignal }>,
  ) {
    this.chamadas.push({ solicitacao, sinal: opcoes?.sinal });
    return this.resposta;
  }
}

describe('FerramentaDiagnostico', () => {
  it('mapeia somente o contexto V1 e propaga o cancelamento', async () => {
    const porta = new PortaControlada();
    const ferramenta = criarFerramentaDiagnostico(porta);
    const controlador = new AbortController();
    const contexto = criarContextoGlobal({
      textoOriginal: 'Meu motor esta falhando.',
      origem: 'voz',
      sessaoId: 'sessao-1',
      agora: '2026-08-02T10:30:00.000-03:00',
      sinal: controlador.signal,
    });

    await expect(
      ferramenta.executar(
        {
          idExecucao: contexto.execucaoId,
          ferramenta: 'diagnostico',
          acao: 'analisar',
          argumentos: {},
        },
        contexto,
      ),
    ).resolves.toMatchObject({
      tipo: 'diagnostico',
      erro: false,
      resultado: resultadoValido,
    });

    expect(porta.chamadas).toHaveLength(1);
    expect(porta.chamadas[0]).toEqual({
      solicitacao: {
        versao: '1.0',
        sessaoId: 'sessao-1',
        execucaoId: contexto.execucaoId,
        pergunta: 'Meu motor esta falhando.',
        contexto: {
          idioma: 'pt-BR',
          agora: '2026-08-02T10:30:00.000-03:00',
          origem: 'voz',
        },
      },
      sinal: controlador.signal,
    });

    const dadosEnviados = JSON.stringify(porta.chamadas[0].solicitacao);
    expect(dadosEnviados).not.toMatch(/instalacaoId|nomePreferido/i);
  });

  it('rejeita acao desconhecida antes de acessar a porta', async () => {
    const porta = new PortaControlada();
    const ferramenta = criarFerramentaDiagnostico(porta);
    const contexto = criarContextoGlobal({ textoOriginal: 'teste' });

    await expect(
      ferramenta.executar(
        {
          idExecucao: contexto.execucaoId,
          ferramenta: 'diagnostico',
          acao: 'desconhecida',
          argumentos: {},
        },
        contexto,
      ),
    ).rejects.toThrow(/suportada/);
    expect(porta.chamadas).toHaveLength(0);
  });
});

describe('Composicao da FerramentaDiagnostico', () => {
  it('falha de forma fechada sem uma porta segura injetada', async () => {
    const sistema = criarSistemaDeFerramentas();
    const contexto = criarContextoGlobal({
      textoOriginal: 'diagnosticar o carro',
    });

    await expect(sistema.executar(contexto)).resolves.toMatchObject({
      tipo: 'diagnostico',
      erro: true,
      falha: { codigo: 'SERVICO_INDISPONIVEL' },
    });
  });

  it('aceita uma porta injetada sem alterar o registro existente', async () => {
    const porta = new PortaControlada();
    const sistema = criarSistemaDeFerramentas({ portaDiagnostico: porta });
    const contexto = criarContextoGlobal({
      textoOriginal: 'diagnosticar o carro',
    });

    await expect(sistema.executar(contexto)).resolves.toMatchObject({
      tipo: 'diagnostico',
      erro: false,
    });
    expect(porta.chamadas).toHaveLength(1);
    expect(sistema.registro.listar().map(({ metadados }) => metadados.id)).toEqual(
      ['agenda', 'diagnostico', 'conversa'],
    );
    expect(
      sistema.registro
        .listarDefinicoes({ somenteDisponiveis: true })
        .map(({ nome }) => nome)
    ).toEqual([
      'agenda_listar',
      'agenda_criar',
      'agenda_preparar_cancelamento',
      'agenda_selecionar_cancelamento',
      'agenda_confirmar_cancelamento',
      'agenda_desistir_cancelamento',
      'diagnostico_analisar',
    ]);
  });
});
