import { describe, expect, it } from 'vitest';

import type { PortaDiagnostico } from '../../../../types/diagnostico/porta-diagnostico';
import type {
  CodigoErroDiagnosticoV1,
  RespostaPortaDiagnosticoV1,
  ResultadoDiagnosticoV1,
  SolicitacaoDiagnosticoV1,
} from '..';
import {
  validarRespostaPortaDiagnosticoV1,
  validarResultadoDiagnosticoV1,
  validarSolicitacaoDiagnosticoV1,
} from '..';

function criarSolicitacao(
  alteracoes: Partial<SolicitacaoDiagnosticoV1> = {},
): SolicitacaoDiagnosticoV1 {
  return {
    versao: '1.0',
    sessaoId: 'sessao-1',
    execucaoId: 'execucao-1',
    pergunta: 'O motor falha quando acelero. O que pode ser?',
    contexto: {
      idioma: 'pt-BR',
      agora: '2026-07-30T14:00:00-03:00',
      origem: 'texto',
    },
    ...alteracoes,
  };
}

function criarResultado(
  alteracoes: Partial<ResultadoDiagnosticoV1> = {},
): ResultadoDiagnosticoV1 {
  return {
    versao: '1.0',
    estado: 'triagem',
    resumo: 'Há causas possíveis que precisam ser verificadas.',
    sintomas: ['Falha durante a aceleração'],
    hipoteses: [
      {
        titulo: 'Falha de ignição',
        explicacao: 'Pode haver uma falha intermitente no sistema de ignição.',
        nivelConfianca: 'medio',
      },
    ],
    perguntasComplementares: [],
    verificacoesSeguras: [
      {
        titulo: 'Observar o painel',
        instrucoes: ['Verifique se a luz de injeção está acesa.'],
        requerProfissional: false,
      },
    ],
    alertas: [],
    textoFalado:
      'Há algumas possibilidades. Mostrei verificações seguras na tela.',
    ...alteracoes,
  };
}

function possuiErro(
  validacao:
    | ReturnType<typeof validarResultadoDiagnosticoV1>
    | ReturnType<typeof validarSolicitacaoDiagnosticoV1>
    | ReturnType<typeof validarRespostaPortaDiagnosticoV1>,
  caminho: string,
) {
  return (
    !validacao.valido &&
    validacao.erros.some((erro) => erro.caminho === caminho)
  );
}

describe('SolicitacaoDiagnosticoV1', () => {
  it('aceita a solicitação mínima com correlação e contexto', () => {
    expect(validarSolicitacaoDiagnosticoV1(criarSolicitacao())).toMatchObject({
      valido: true,
    });
  });

  it('aceita dados opcionais do veículo', () => {
    const solicitacao = criarSolicitacao({
      veiculo: {
        marca: 'Volkswagen',
        modelo: 'Gol',
        ano: 2020,
        motorizacao: '1.0 flex',
      },
    });

    expect(validarSolicitacaoDiagnosticoV1(solicitacao)).toMatchObject({
      valido: true,
    });
  });

  it.each(['sessaoId', 'execucaoId'] as const)(
    'exige o identificador %s',
    (campo) => {
      const solicitacao = {
        ...criarSolicitacao(),
        [campo]: undefined,
      };

      expect(
        possuiErro(validarSolicitacaoDiagnosticoV1(solicitacao), campo),
      ).toBe(true);
    },
  );

  it('exige pergunta não vazia', () => {
    const validacao = validarSolicitacaoDiagnosticoV1(
      criarSolicitacao({ pergunta: ' ' }),
    );

    expect(possuiErro(validacao, 'pergunta')).toBe(true);
  });

  it('exige data ISO completa com fuso ou offset', () => {
    const validacao = validarSolicitacaoDiagnosticoV1(
      criarSolicitacao({
        contexto: {
          idioma: 'pt-BR',
          agora: '2026-07-30',
          origem: 'voz',
        },
      }),
    );

    expect(possuiErro(validacao, 'contexto.agora')).toBe(true);
  });

  it('é serializável em JSON sem transformar os identificadores', () => {
    const solicitacao = criarSolicitacao();
    const copia = JSON.parse(JSON.stringify(solicitacao));

    expect(copia).toEqual(solicitacao);
    expect(validarSolicitacaoDiagnosticoV1(copia)).toMatchObject({
      valido: true,
    });
  });

  it('rejeita campos desconhecidos fora das áreas extensíveis', () => {
    const validacao = validarSolicitacaoDiagnosticoV1({
      ...criarSolicitacao(),
      provedor: 'openai',
    });

    expect(possuiErro(validacao, '$.provedor')).toBe(true);
  });
});

describe('ResultadoDiagnosticoV1', () => {
  it('aceita triagem com hipótese de confiança baixa ou média', () => {
    const baixa = criarResultado({
      hipoteses: [
        {
          titulo: 'Combustível',
          explicacao: 'A alimentação pode estar irregular.',
          nivelConfianca: 'baixo',
        },
      ],
    });

    expect(validarResultadoDiagnosticoV1(baixa)).toMatchObject({
      valido: true,
    });
    expect(validarResultadoDiagnosticoV1(criarResultado())).toMatchObject({
      valido: true,
    });
  });

  it('rejeita confiança alta', () => {
    const resultado = criarResultado({
      hipoteses: [
        {
          titulo: 'Causa definitiva',
          explicacao: 'Não pode ser marcada como confiança alta na V1.',
          nivelConfianca: 'alto',
        } as never,
      ],
    });
    const validacao = validarResultadoDiagnosticoV1(resultado);

    expect(possuiErro(validacao, 'hipoteses[0].nivelConfianca')).toBe(true);
  });

  it('exige o campo sintomas, mas aceita uma lista vazia', () => {
    const semSintomas = {
      ...criarResultado(),
      sintomas: undefined,
    };
    const listaVazia = criarResultado({ sintomas: [] });

    expect(
      possuiErro(
        validarResultadoDiagnosticoV1(semSintomas),
        'sintomas',
      ),
    ).toBe(true);
    expect(validarResultadoDiagnosticoV1(listaVazia)).toMatchObject({
      valido: true,
    });
  });

  it('exige pergunta complementar quando precisa de informação', () => {
    const invalido = criarResultado({
      estado: 'precisa_informacao',
      hipoteses: [],
      perguntasComplementares: [],
      verificacoesSeguras: [],
    });
    const valido = criarResultado({
      estado: 'precisa_informacao',
      hipoteses: [],
      perguntasComplementares: ['A falha ocorre com o motor frio?'],
      verificacoesSeguras: [],
    });

    expect(
      possuiErro(
        validarResultadoDiagnosticoV1(invalido),
        'perguntasComplementares',
      ),
    ).toBe(true);
    expect(validarResultadoDiagnosticoV1(valido)).toMatchObject({
      valido: true,
    });
  });

  it('exige hipótese na triagem', () => {
    const validacao = validarResultadoDiagnosticoV1(
      criarResultado({ hipoteses: [] }),
    );

    expect(possuiErro(validacao, 'hipoteses')).toBe(true);
  });

  it('proíbe alerta crítico na triagem', () => {
    const validacao = validarResultadoDiagnosticoV1(
      criarResultado({
        alertas: [
          {
            severidade: 'critico',
            mensagem: 'Pare o veículo.',
            interromperUsoVeiculo: true,
          },
        ],
      }),
    );

    expect(possuiErro(validacao, 'alertas')).toBe(true);
    expect(possuiErro(validacao, 'estado')).toBe(true);
  });

  it('exige no risco um alerta crítico que interrompa o uso', () => {
    const semInterrupcao = criarResultado({
      estado: 'risco',
      alertas: [
        {
          severidade: 'critico',
          mensagem: 'Há risco potencial.',
          interromperUsoVeiculo: false,
        },
      ],
    });
    const valido = criarResultado({
      estado: 'risco',
      alertas: [
        {
          severidade: 'critico',
          mensagem: 'Pare o veículo em local seguro.',
          interromperUsoVeiculo: true,
        },
      ],
    });

    expect(
      possuiErro(
        validarResultadoDiagnosticoV1(semInterrupcao),
        'alertas',
      ),
    ).toBe(true);
    expect(validarResultadoDiagnosticoV1(valido)).toMatchObject({
      valido: true,
    });
  });

  it('exige estado risco sempre que existir alerta crítico', () => {
    const validacao = validarResultadoDiagnosticoV1(
      criarResultado({
        estado: 'precisa_informacao',
        hipoteses: [],
        perguntasComplementares: ['Há fumaça ou cheiro de queimado?'],
        verificacoesSeguras: [],
        alertas: [
          {
            severidade: 'critico',
            mensagem: 'Não prossiga.',
            interromperUsoVeiculo: true,
          },
        ],
      }),
    );

    expect(possuiErro(validacao, 'estado')).toBe(true);
  });

  it('exige hipóteses e verificações vazias quando não suportado', () => {
    const invalido = criarResultado({
      estado: 'nao_suportado',
    });
    const valido = criarResultado({
      estado: 'nao_suportado',
      sintomas: [],
      hipoteses: [],
      verificacoesSeguras: [],
    });

    expect(possuiErro(validarResultadoDiagnosticoV1(invalido), 'estado')).toBe(
      true,
    );
    expect(validarResultadoDiagnosticoV1(valido)).toMatchObject({
      valido: true,
    });
  });

  it('exige texto falado explícito e curto', () => {
    const vazio = validarResultadoDiagnosticoV1(
      criarResultado({ textoFalado: ' ' }),
    );
    const longo = validarResultadoDiagnosticoV1(
      criarResultado({ textoFalado: 'a'.repeat(501) }),
    );

    expect(possuiErro(vazio, 'textoFalado')).toBe(true);
    expect(possuiErro(longo, 'textoFalado')).toBe(true);
  });

  it('aceita metadados conhecidos e extensões JSON', () => {
    const resultado = criarResultado({
      metadados: {
        idCorrelacao: 'correlacao-1',
        geradoEm: '2026-07-30T14:00:02-03:00',
        duracaoMs: 1_250,
        versaoPoliticaSeguranca: '1',
        extensoes: {
          futura: {
            habilitada: true,
            valores: [1, 'dois', null],
          },
        },
      },
    });

    expect(validarResultadoDiagnosticoV1(resultado)).toMatchObject({
      valido: true,
    });
  });

  it('rejeita campo desconhecido diretamente nos metadados', () => {
    const validacao = validarResultadoDiagnosticoV1(
      criarResultado({
        metadados: {
          provedor: 'interno',
        } as never,
      }),
    );

    expect(possuiErro(validacao, 'metadados.provedor')).toBe(true);
  });

  it('rejeita extensões não serializáveis e referências cíclicas', () => {
    const ciclo: Record<string, unknown> = {};
    ciclo.proprio = ciclo;

    const funcao = validarResultadoDiagnosticoV1(
      criarResultado({
        metadados: {
          extensoes: { acao: (() => undefined) as never },
        },
      }),
    );
    const ciclico = validarResultadoDiagnosticoV1(
      criarResultado({
        metadados: {
          extensoes: ciclo as never,
        },
      }),
    );

    expect(possuiErro(funcao, 'metadados.extensoes')).toBe(true);
    expect(possuiErro(ciclico, 'metadados.extensoes')).toBe(true);
  });

  it('não aplica congelamento em runtime', () => {
    const resultado = criarResultado();

    expect(Object.isFrozen(resultado)).toBe(false);
    expect(Object.isFrozen(resultado.hipoteses)).toBe(false);
  });
});

describe('RespostaPortaDiagnosticoV1', () => {
  it('valida a união de sucesso', () => {
    const resposta: RespostaPortaDiagnosticoV1 = {
      sucesso: true,
      resultado: criarResultado(),
    };

    expect(validarRespostaPortaDiagnosticoV1(resposta)).toMatchObject({
      valido: true,
    });
  });

  it.each<CodigoErroDiagnosticoV1>([
    'REQUISICAO_INVALIDA',
    'SERVICO_INDISPONIVEL',
    'TEMPO_LIMITE',
    'LIMITE_ATINGIDO',
    'RESPOSTA_INVALIDA',
    'CANCELADO',
    'ERRO_INTERNO',
  ])('valida o erro operacional %s', (codigo) => {
    const resposta: RespostaPortaDiagnosticoV1 = {
      sucesso: false,
      erro: {
        versao: '1.0',
        codigo,
        mensagem: 'Não foi possível concluir.',
        podeTentarNovamente: codigo !== 'CANCELADO',
      },
    };

    expect(validarRespostaPortaDiagnosticoV1(resposta)).toMatchObject({
      valido: true,
    });
  });

  it('rejeita resposta sem discriminador', () => {
    const validacao = validarRespostaPortaDiagnosticoV1({
      resultado: criarResultado(),
    });

    expect(possuiErro(validacao, 'sucesso')).toBe(true);
  });

  it('permite implementação falsa sem transporte', async () => {
    const porta: PortaDiagnostico = {
      async analisar() {
        return {
          sucesso: false,
          erro: {
            versao: '1.0',
            codigo: 'CANCELADO',
            mensagem: 'Operação cancelada.',
            podeTentarNovamente: false,
          },
        };
      },
    };

    await expect(porta.analisar(criarSolicitacao())).resolves.toMatchObject({
      sucesso: false,
      erro: { codigo: 'CANCELADO' },
    });
  });
});

// Readonly protege o contrato em tempo de compilação. Este bloco não é
// executado e existe para que o TypeScript impeça mutações diretas.
function verificarReadonlyEmCompilacao(
  solicitacao: SolicitacaoDiagnosticoV1,
  resultado: ResultadoDiagnosticoV1,
) {
  // @ts-expect-error propriedade somente leitura
  solicitacao.execucaoId = 'outra-execucao';
  // @ts-expect-error lista somente leitura
  resultado.sintomas.push('novo sintoma');
  // @ts-expect-error propriedade aninhada somente leitura
  resultado.hipoteses[0].titulo = 'outra hipótese';
}

void verificarReadonlyEmCompilacao;
