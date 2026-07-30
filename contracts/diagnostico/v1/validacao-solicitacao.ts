import type { SolicitacaoDiagnosticoV1 } from './solicitacao-diagnostico';
import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from './solicitacao-diagnostico';
import {
  adicionarErro,
  concluirValidacao,
  ehRegistro,
  type ErroValidacaoContratoV1,
  type ResultadoValidacaoContratoV1,
  validarChavesConhecidas,
  validarDataIsoCompleta,
  validarTexto,
} from './validacao';

const LIMITE_IDENTIFICADOR = 128;
const LIMITE_PERGUNTA = 2_000;
const LIMITE_CAMPO_VEICULO = 100;

function validarContexto(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
) {
  if (!ehRegistro(valor)) {
    adicionarErro(
      erros,
      'contexto',
      valor === undefined ? 'campo_obrigatorio' : 'tipo_invalido',
      'Contexto inválido.',
    );
    return;
  }

  validarChavesConhecidas(
    valor,
    ['idioma', 'agora', 'origem'],
    'contexto',
    erros,
  );

  if (valor.idioma !== 'pt-BR') {
    adicionarErro(
      erros,
      'contexto.idioma',
      'valor_invalido',
      'O idioma suportado na V1 é pt-BR.',
    );
  }
  validarDataIsoCompleta(valor.agora, 'contexto.agora', erros);
  if (valor.origem !== 'texto' && valor.origem !== 'voz') {
    adicionarErro(
      erros,
      'contexto.origem',
      'valor_invalido',
      'Origem deve ser texto ou voz.',
    );
  }
}

function validarVeiculo(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
) {
  if (valor === undefined) {
    return;
  }
  if (!ehRegistro(valor)) {
    adicionarErro(
      erros,
      'veiculo',
      'tipo_invalido',
      'Veículo inválido.',
    );
    return;
  }

  validarChavesConhecidas(
    valor,
    ['marca', 'modelo', 'ano', 'motorizacao'],
    'veiculo',
    erros,
  );
  validarTexto(valor.marca, 'veiculo.marca', erros, {
    tamanhoMaximo: LIMITE_CAMPO_VEICULO,
  });
  validarTexto(valor.modelo, 'veiculo.modelo', erros, {
    tamanhoMaximo: LIMITE_CAMPO_VEICULO,
  });
  validarTexto(valor.motorizacao, 'veiculo.motorizacao', erros, {
    tamanhoMaximo: LIMITE_CAMPO_VEICULO,
  });

  if (
    valor.ano !== undefined &&
    (!Number.isInteger(valor.ano) ||
      (valor.ano as number) < 1886 ||
      (valor.ano as number) > 9999)
  ) {
    adicionarErro(
      erros,
      'veiculo.ano',
      'valor_invalido',
      'Ano do veículo inválido.',
    );
  }
}

export function validarSolicitacaoDiagnosticoV1(
  valor: unknown,
): ResultadoValidacaoContratoV1<SolicitacaoDiagnosticoV1> {
  const erros: ErroValidacaoContratoV1[] = [];

  if (!ehRegistro(valor)) {
    adicionarErro(
      erros,
      '$',
      'tipo_invalido',
      'Solicitação deve ser um objeto.',
    );
    return concluirValidacao(valor, erros);
  }

  validarChavesConhecidas(
    valor,
    [
      'versao',
      'sessaoId',
      'execucaoId',
      'pergunta',
      'contexto',
      'veiculo',
    ],
    '$',
    erros,
  );

  if (valor.versao !== VERSAO_CONTRATO_DIAGNOSTICO_V1) {
    adicionarErro(
      erros,
      'versao',
      valor.versao === undefined
        ? 'campo_obrigatorio'
        : 'valor_invalido',
      'Versão de contrato não suportada.',
    );
  }
  validarTexto(valor.sessaoId, 'sessaoId', erros, {
    obrigatorio: true,
    tamanhoMaximo: LIMITE_IDENTIFICADOR,
  });
  validarTexto(valor.execucaoId, 'execucaoId', erros, {
    obrigatorio: true,
    tamanhoMaximo: LIMITE_IDENTIFICADOR,
  });
  validarTexto(valor.pergunta, 'pergunta', erros, {
    obrigatorio: true,
    tamanhoMaximo: LIMITE_PERGUNTA,
  });
  validarContexto(valor.contexto, erros);
  validarVeiculo(valor.veiculo, erros);

  return concluirValidacao(valor, erros);
}
