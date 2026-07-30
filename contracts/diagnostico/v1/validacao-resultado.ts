import type {
  AlertaDiagnosticoV1,
  EstadoDiagnosticoV1,
  ResultadoDiagnosticoV1,
} from './resultado-diagnostico';
import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from './solicitacao-diagnostico';
import {
  adicionarErro,
  concluirValidacao,
  ehRegistro,
  ehValorJson,
  type ErroValidacaoContratoV1,
  type ResultadoValidacaoContratoV1,
  validarChavesConhecidas,
  validarDataIsoCompleta,
  validarListaDeTextos,
  validarTexto,
} from './validacao';

const ESTADOS: readonly EstadoDiagnosticoV1[] = [
  'precisa_informacao',
  'triagem',
  'risco',
  'nao_suportado',
];
const LIMITE_TEXTO_CURTO = 500;
const LIMITE_RESUMO = 2_000;

function validarHipoteses(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
) {
  if (!Array.isArray(valor)) {
    adicionarErro(
      erros,
      'hipoteses',
      valor === undefined ? 'campo_obrigatorio' : 'tipo_invalido',
      'Esperada uma lista de hipóteses.',
    );
    return;
  }

  valor.forEach((hipotese, indice) => {
    const caminho = `hipoteses[${indice}]`;
    if (!ehRegistro(hipotese)) {
      adicionarErro(
        erros,
        caminho,
        'tipo_invalido',
        'Hipótese inválida.',
      );
      return;
    }
    validarChavesConhecidas(
      hipotese,
      ['titulo', 'explicacao', 'nivelConfianca', 'evidencias'],
      caminho,
      erros,
    );
    validarTexto(hipotese.titulo, `${caminho}.titulo`, erros, {
      obrigatorio: true,
      tamanhoMaximo: LIMITE_TEXTO_CURTO,
    });
    validarTexto(
      hipotese.explicacao,
      `${caminho}.explicacao`,
      erros,
      { obrigatorio: true, tamanhoMaximo: LIMITE_RESUMO },
    );
    if (
      hipotese.nivelConfianca !== 'baixo' &&
      hipotese.nivelConfianca !== 'medio'
    ) {
      adicionarErro(
        erros,
        `${caminho}.nivelConfianca`,
        'valor_invalido',
        'A confiança deve ser baixa ou média.',
      );
    }
    if (hipotese.evidencias !== undefined) {
      validarListaDeTextos(
        hipotese.evidencias,
        `${caminho}.evidencias`,
        erros,
      );
    }
  });
}

function validarVerificacoes(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
) {
  if (!Array.isArray(valor)) {
    adicionarErro(
      erros,
      'verificacoesSeguras',
      valor === undefined ? 'campo_obrigatorio' : 'tipo_invalido',
      'Esperada uma lista de verificações seguras.',
    );
    return;
  }

  valor.forEach((verificacao, indice) => {
    const caminho = `verificacoesSeguras[${indice}]`;
    if (!ehRegistro(verificacao)) {
      adicionarErro(
        erros,
        caminho,
        'tipo_invalido',
        'Verificação segura inválida.',
      );
      return;
    }
    validarChavesConhecidas(
      verificacao,
      ['titulo', 'instrucoes', 'requerProfissional'],
      caminho,
      erros,
    );
    validarTexto(verificacao.titulo, `${caminho}.titulo`, erros, {
      obrigatorio: true,
      tamanhoMaximo: LIMITE_TEXTO_CURTO,
    });
    validarListaDeTextos(
      verificacao.instrucoes,
      `${caminho}.instrucoes`,
      erros,
    );
    if (typeof verificacao.requerProfissional !== 'boolean') {
      adicionarErro(
        erros,
        `${caminho}.requerProfissional`,
        verificacao.requerProfissional === undefined
          ? 'campo_obrigatorio'
          : 'tipo_invalido',
        'Esperado valor booleano.',
      );
    }
  });
}

function validarAlertas(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
) {
  if (!Array.isArray(valor)) {
    adicionarErro(
      erros,
      'alertas',
      valor === undefined ? 'campo_obrigatorio' : 'tipo_invalido',
      'Esperada uma lista de alertas.',
    );
    return;
  }

  valor.forEach((alerta, indice) => {
    const caminho = `alertas[${indice}]`;
    if (!ehRegistro(alerta)) {
      adicionarErro(
        erros,
        caminho,
        'tipo_invalido',
        'Alerta inválido.',
      );
      return;
    }
    validarChavesConhecidas(
      alerta,
      ['severidade', 'mensagem', 'interromperUsoVeiculo'],
      caminho,
      erros,
    );
    if (
      alerta.severidade !== 'informativo' &&
      alerta.severidade !== 'atencao' &&
      alerta.severidade !== 'critico'
    ) {
      adicionarErro(
        erros,
        `${caminho}.severidade`,
        'valor_invalido',
        'Severidade inválida.',
      );
    }
    validarTexto(alerta.mensagem, `${caminho}.mensagem`, erros, {
      obrigatorio: true,
      tamanhoMaximo: LIMITE_RESUMO,
    });
    if (typeof alerta.interromperUsoVeiculo !== 'boolean') {
      adicionarErro(
        erros,
        `${caminho}.interromperUsoVeiculo`,
        alerta.interromperUsoVeiculo === undefined
          ? 'campo_obrigatorio'
          : 'tipo_invalido',
        'Esperado valor booleano.',
      );
    }
  });
}

function validarMetadados(
  valor: unknown,
  erros: ErroValidacaoContratoV1[],
) {
  if (valor === undefined) {
    return;
  }
  if (!ehRegistro(valor)) {
    adicionarErro(
      erros,
      'metadados',
      'tipo_invalido',
      'Metadados inválidos.',
    );
    return;
  }

  validarChavesConhecidas(
    valor,
    [
      'idCorrelacao',
      'geradoEm',
      'duracaoMs',
      'versaoPoliticaSeguranca',
      'extensoes',
    ],
    'metadados',
    erros,
  );
  validarTexto(valor.idCorrelacao, 'metadados.idCorrelacao', erros, {
    tamanhoMaximo: 128,
  });
  if (valor.geradoEm !== undefined) {
    validarDataIsoCompleta(
      valor.geradoEm,
      'metadados.geradoEm',
      erros,
    );
  }
  if (
    valor.duracaoMs !== undefined &&
    (typeof valor.duracaoMs !== 'number' ||
      !Number.isFinite(valor.duracaoMs) ||
      valor.duracaoMs < 0)
  ) {
    adicionarErro(
      erros,
      'metadados.duracaoMs',
      'valor_invalido',
      'Duração deve ser um número finito não negativo.',
    );
  }
  validarTexto(
    valor.versaoPoliticaSeguranca,
    'metadados.versaoPoliticaSeguranca',
    erros,
    { tamanhoMaximo: 100 },
  );
  if (
    valor.extensoes !== undefined &&
    (!ehRegistro(valor.extensoes) || !ehValorJson(valor.extensoes))
  ) {
    adicionarErro(
      erros,
      'metadados.extensoes',
      'tipo_invalido',
      'Extensões devem conter somente valores JSON.',
    );
  }
}

function validarInvariantesDeEstado(
  valor: Record<string, unknown>,
  erros: ErroValidacaoContratoV1[],
) {
  const estado = valor.estado;
  const hipoteses = Array.isArray(valor.hipoteses)
    ? valor.hipoteses
    : [];
  const perguntas = Array.isArray(valor.perguntasComplementares)
    ? valor.perguntasComplementares
    : [];
  const verificacoes = Array.isArray(valor.verificacoesSeguras)
    ? valor.verificacoesSeguras
    : [];
  const alertas = Array.isArray(valor.alertas)
    ? (valor.alertas as AlertaDiagnosticoV1[])
    : [];
  const possuiAlertaCritico = alertas.some(
    (alerta) => alerta?.severidade === 'critico',
  );
  const possuiAlertaCriticoComInterrupcao = alertas.some(
    (alerta) =>
      alerta?.severidade === 'critico' &&
      alerta?.interromperUsoVeiculo === true,
  );

  if (estado === 'precisa_informacao' && perguntas.length === 0) {
    adicionarErro(
      erros,
      'perguntasComplementares',
      'invariante_violada',
      'O estado precisa_informacao exige uma pergunta complementar.',
    );
  }

  if (estado === 'triagem' && hipoteses.length === 0) {
    adicionarErro(
      erros,
      'hipoteses',
      'invariante_violada',
      'O estado triagem exige pelo menos uma hipótese.',
    );
  }

  if (estado === 'triagem' && possuiAlertaCritico) {
    adicionarErro(
      erros,
      'alertas',
      'invariante_violada',
      'Alerta crítico exige o estado risco.',
    );
  }

  if (estado === 'risco' && !possuiAlertaCriticoComInterrupcao) {
    adicionarErro(
      erros,
      'alertas',
      'invariante_violada',
      'O estado risco exige alerta crítico com interrupção do uso.',
    );
  }

  if (estado !== 'risco' && possuiAlertaCritico) {
    adicionarErro(
      erros,
      'estado',
      'invariante_violada',
      'A presença de alerta crítico exige o estado risco.',
    );
  }

  if (
    estado === 'nao_suportado' &&
    (hipoteses.length > 0 || verificacoes.length > 0)
  ) {
    adicionarErro(
      erros,
      'estado',
      'invariante_violada',
      'O estado nao_suportado exige hipóteses e verificações vazias.',
    );
  }
}

export function validarResultadoDiagnosticoV1(
  valor: unknown,
): ResultadoValidacaoContratoV1<ResultadoDiagnosticoV1> {
  const erros: ErroValidacaoContratoV1[] = [];

  if (!ehRegistro(valor)) {
    adicionarErro(
      erros,
      '$',
      'tipo_invalido',
      'Resultado deve ser um objeto.',
    );
    return concluirValidacao(valor, erros);
  }

  validarChavesConhecidas(
    valor,
    [
      'versao',
      'estado',
      'resumo',
      'sintomas',
      'hipoteses',
      'perguntasComplementares',
      'verificacoesSeguras',
      'alertas',
      'textoFalado',
      'metadados',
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
  if (!ESTADOS.includes(valor.estado as EstadoDiagnosticoV1)) {
    adicionarErro(
      erros,
      'estado',
      valor.estado === undefined
        ? 'campo_obrigatorio'
        : 'valor_invalido',
      'Estado de diagnóstico inválido.',
    );
  }
  validarTexto(valor.resumo, 'resumo', erros, {
    obrigatorio: true,
    tamanhoMaximo: LIMITE_RESUMO,
  });
  validarListaDeTextos(valor.sintomas, 'sintomas', erros);
  validarHipoteses(valor.hipoteses, erros);
  validarListaDeTextos(
    valor.perguntasComplementares,
    'perguntasComplementares',
    erros,
  );
  validarVerificacoes(valor.verificacoesSeguras, erros);
  validarAlertas(valor.alertas, erros);
  validarTexto(valor.textoFalado, 'textoFalado', erros, {
    obrigatorio: true,
    tamanhoMaximo: LIMITE_TEXTO_CURTO,
  });
  validarMetadados(valor.metadados, erros);
  validarInvariantesDeEstado(valor, erros);

  return concluirValidacao(valor, erros);
}
