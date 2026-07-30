import type {
  RespostaPortaDiagnosticoV1,
  SolicitacaoDiagnosticoV1,
} from '../../../contracts/diagnostico/v1';
import {
  validarRespostaPortaDiagnosticoV1,
  validarSolicitacaoDiagnosticoV1,
} from '../../../contracts/diagnostico/v1';

export class ErroSerializacaoSolicitacao extends Error {
  constructor() {
    super('Solicitação incompatível com o contrato de diagnóstico V1.');
    this.name = 'ErroSerializacaoSolicitacao';
  }
}

export class ErroDesserializacaoResposta extends Error {
  constructor(
    readonly motivo:
      | 'corpo_ausente'
      | 'corpo_excessivo'
      | 'json_invalido'
      | 'contrato_invalido',
  ) {
    super('Resposta incompatível com o contrato de diagnóstico V1.');
    this.name = 'ErroDesserializacaoResposta';
  }
}

export function serializarSolicitacaoDiagnosticoV1(
  solicitacao: SolicitacaoDiagnosticoV1,
): string {
  const validacao = validarSolicitacaoDiagnosticoV1(solicitacao);
  if (!validacao.valido) {
    throw new ErroSerializacaoSolicitacao();
  }

  try {
    return JSON.stringify(validacao.valor);
  } catch {
    throw new ErroSerializacaoSolicitacao();
  }
}

function contarBytesUtf8(texto: string): number {
  let bytes = 0;
  for (const caractere of texto) {
    const codigo = caractere.codePointAt(0) ?? 0;
    bytes +=
      codigo <= 0x7f
        ? 1
        : codigo <= 0x7ff
          ? 2
          : codigo <= 0xffff
            ? 3
            : 4;
  }
  return bytes;
}

export async function desserializarRespostaDiagnosticoV1(
  resposta: Response,
  tamanhoMaximoBytes: number,
): Promise<RespostaPortaDiagnosticoV1> {
  const tamanhoDeclarado = resposta.headers.get('content-length');
  if (
    tamanhoDeclarado !== null &&
    Number.isFinite(Number(tamanhoDeclarado)) &&
    Number(tamanhoDeclarado) > tamanhoMaximoBytes
  ) {
    throw new ErroDesserializacaoResposta('corpo_excessivo');
  }

  const texto = await resposta.text();
  if (texto.trim().length === 0) {
    throw new ErroDesserializacaoResposta('corpo_ausente');
  }
  if (contarBytesUtf8(texto) > tamanhoMaximoBytes) {
    throw new ErroDesserializacaoResposta('corpo_excessivo');
  }

  let corpo: unknown;
  try {
    corpo = JSON.parse(texto);
  } catch {
    throw new ErroDesserializacaoResposta('json_invalido');
  }

  const validacao = validarRespostaPortaDiagnosticoV1(corpo);
  if (!validacao.valido) {
    throw new ErroDesserializacaoResposta('contrato_invalido');
  }
  return validacao.valor;
}
