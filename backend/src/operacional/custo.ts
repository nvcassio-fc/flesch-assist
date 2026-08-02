export type PrecosTokens = Readonly<{
  entradaMicroUsdPorMilhao: number;
  saidaMicroUsdPorMilhao: number;
}>;

export function calcularCustoMicroUsd(
  tokensEntrada: number,
  tokensSaida: number,
  precos: PrecosTokens,
) {
  for (const valor of [tokensEntrada, tokensSaida, precos.entradaMicroUsdPorMilhao, precos.saidaMicroUsdPorMilhao]) {
    if (!Number.isSafeInteger(valor) || valor < 0) throw new Error('valores de custo devem ser inteiros seguros não negativos.');
  }
  return Math.ceil(
    (tokensEntrada * precos.entradaMicroUsdPorMilhao +
      tokensSaida * precos.saidaMicroUsdPorMilhao) / 1_000_000,
  );
}
