export const MODELO_DIAGNOSTICO_OPENAI_PADRAO =
  'gpt-5.6-luna';
export const MAX_OUTPUT_TOKENS_DIAGNOSTICO_PADRAO = 8_000;
export const ESFORCO_RACIOCINIO_DIAGNOSTICO_PADRAO = 'low';

export type EsforcoRaciocinioDiagnosticoOpenAI =
  | 'none'
  | 'low'
  | 'medium'
  | 'high';

export type OpcoesProvedorDiagnosticoOpenAI = Readonly<{
  apiKey: string;
  segredoSafetyIdentifier: string;
  modelo?: string;
  maxOutputTokens?: number;
  esforcoRaciocinio?: EsforcoRaciocinioDiagnosticoOpenAI;
}>;

export type ConfiguracaoProvedorDiagnosticoOpenAI = Readonly<{
  apiKey: string;
  segredoSafetyIdentifier: string;
  modelo: string;
  maxOutputTokens: number;
  esforcoRaciocinio: EsforcoRaciocinioDiagnosticoOpenAI;
}>;

const ESFORCOS_VALIDOS: readonly EsforcoRaciocinioDiagnosticoOpenAI[] =
  ['none', 'low', 'medium', 'high'];

function exigirTextoNaoVazio(valor: string, campo: string) {
  if (valor.trim().length === 0) {
    throw new Error(`${campo} deve ser informado.`);
  }
  return valor;
}

export function criarConfiguracaoProvedorDiagnosticoOpenAI(
  opcoes: OpcoesProvedorDiagnosticoOpenAI,
): ConfiguracaoProvedorDiagnosticoOpenAI {
  const segredo = exigirTextoNaoVazio(
    opcoes.segredoSafetyIdentifier,
    'segredoSafetyIdentifier',
  );
  if (Buffer.byteLength(segredo, 'utf8') < 32) {
    throw new Error(
      'segredoSafetyIdentifier deve possuir pelo menos 32 bytes.',
    );
  }

  const maxOutputTokens =
    opcoes.maxOutputTokens ??
    MAX_OUTPUT_TOKENS_DIAGNOSTICO_PADRAO;
  if (!Number.isInteger(maxOutputTokens) || maxOutputTokens <= 0) {
    throw new Error('maxOutputTokens deve ser um inteiro positivo.');
  }

  const esforcoRaciocinio =
    opcoes.esforcoRaciocinio ??
    ESFORCO_RACIOCINIO_DIAGNOSTICO_PADRAO;
  if (!ESFORCOS_VALIDOS.includes(esforcoRaciocinio)) {
    throw new Error('esforcoRaciocinio não é suportado.');
  }

  return {
    apiKey: exigirTextoNaoVazio(opcoes.apiKey, 'apiKey'),
    segredoSafetyIdentifier: segredo,
    modelo: exigirTextoNaoVazio(
      opcoes.modelo ?? MODELO_DIAGNOSTICO_OPENAI_PADRAO,
      'modelo',
    ),
    maxOutputTokens,
    esforcoRaciocinio,
  };
}
