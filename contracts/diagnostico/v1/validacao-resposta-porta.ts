import type {
  CodigoErroDiagnosticoV1,
  ErroDiagnosticoV1,
  RespostaPortaDiagnosticoV1,
} from './erro-diagnostico';
import { validarResultadoDiagnosticoV1 } from './validacao-resultado';
import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from './solicitacao-diagnostico';
import {
  adicionarErro,
  concluirValidacao,
  ehRegistro,
  type ErroValidacaoContratoV1,
  type ResultadoValidacaoContratoV1,
  validarChavesConhecidas,
  validarTexto,
} from './validacao';

const CODIGOS: readonly CodigoErroDiagnosticoV1[] = [
  'REQUISICAO_INVALIDA',
  'SERVICO_INDISPONIVEL',
  'TEMPO_LIMITE',
  'LIMITE_ATINGIDO',
  'RESPOSTA_INVALIDA',
  'CANCELADO',
  'ERRO_INTERNO',
];

function validarErro(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
) {
  if (!ehRegistro(valor)) {
    adicionarErro(
      erros,
      'erro',
      valor === undefined ? 'campo_obrigatorio' : 'tipo_invalido',
      'Erro de diagnóstico inválido.',
    );
    return;
  }

  validarChavesConhecidas(
    valor,
    [
      'versao',
      'codigo',
      'mensagem',
      'podeTentarNovamente',
      'idCorrelacao',
    ],
    'erro',
    erros,
  );
  if (valor.versao !== VERSAO_CONTRATO_DIAGNOSTICO_V1) {
    adicionarErro(
      erros,
      'erro.versao',
      'valor_invalido',
      'Versão de erro não suportada.',
    );
  }
  if (!CODIGOS.includes(valor.codigo as CodigoErroDiagnosticoV1)) {
    adicionarErro(
      erros,
      'erro.codigo',
      'valor_invalido',
      'Código de erro inválido.',
    );
  }
  validarTexto(valor.mensagem, 'erro.mensagem', erros, {
    obrigatorio: true,
    tamanhoMaximo: 500,
  });
  if (typeof valor.podeTentarNovamente !== 'boolean') {
    adicionarErro(
      erros,
      'erro.podeTentarNovamente',
      valor.podeTentarNovamente === undefined
        ? 'campo_obrigatorio'
        : 'tipo_invalido',
      'Esperado valor booleano.',
    );
  }
  validarTexto(valor.idCorrelacao, 'erro.idCorrelacao', erros, {
    tamanhoMaximo: 128,
  });
}

export function validarRespostaPortaDiagnosticoV1(
  valor: unknown,
): ResultadoValidacaoContratoV1<RespostaPortaDiagnosticoV1> {
  const erros: ErroValidacaoContratoV1[] = [];

  if (!ehRegistro(valor)) {
    adicionarErro(
      erros,
      '$',
      'tipo_invalido',
      'Resposta da porta deve ser um objeto.',
    );
    return concluirValidacao(valor, erros);
  }

  if (valor.sucesso === true) {
    validarChavesConhecidas(
      valor,
      ['sucesso', 'resultado'],
      '$',
      erros,
    );
    const validacaoResultado = validarResultadoDiagnosticoV1(
      valor.resultado,
    );
    if (!validacaoResultado.valido) {
      validacaoResultado.erros.forEach((erro) =>
        erros.push({
          ...erro,
          caminho: `resultado.${erro.caminho}`,
        }),
      );
    }
  } else if (valor.sucesso === false) {
    validarChavesConhecidas(valor, ['sucesso', 'erro'], '$', erros);
    validarErro(valor.erro as ErroDiagnosticoV1, erros);
  } else {
    adicionarErro(
      erros,
      'sucesso',
      valor.sucesso === undefined
        ? 'campo_obrigatorio'
        : 'valor_invalido',
      'O discriminador sucesso deve ser booleano.',
    );
  }

  return concluirValidacao(valor, erros);
}
