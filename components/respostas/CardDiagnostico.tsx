import { StyleSheet, View } from 'react-native';

import { useThemeColor } from '../../hooks/use-theme-color';
import type { RespostaAssistente } from '../../types/resposta-assistente';
import { ThemedText } from '../themed-text';
import { ThemedView } from '../themed-view';

type PropriedadesCardDiagnostico = Readonly<{
  resposta: RespostaAssistente;
}>;

export function CardDiagnostico({ resposta }: PropriedadesCardDiagnostico) {
  const borderColor = useThemeColor({}, 'icon');
  const tintColor = useThemeColor({}, 'tint');
  if (resposta.tipo !== 'diagnostico' || resposta.erro) return null;
  const { resultado } = resposta;
  return (
    <ThemedView style={[styles.card, { borderColor }]}>
      <ThemedText type="subtitle">{resultado.resumo}</ThemedText>

      {resultado.alertas.map((alerta, indice) => (
        <View
          key={`${alerta.severidade}-${indice}`}
          style={[styles.secao, styles.alerta, { borderColor: tintColor }]}
        >
          <ThemedText type="defaultSemiBold">
            Alerta {alerta.severidade}
          </ThemedText>
          <ThemedText>{alerta.mensagem}</ThemedText>
          {alerta.interromperUsoVeiculo ? (
            <ThemedText type="defaultSemiBold">
              Interrompa o uso do veículo.
            </ThemedText>
          ) : null}
        </View>
      ))}

      {resultado.sintomas.length > 0 ? (
        <SecaoLista titulo="Sintomas" itens={resultado.sintomas} />
      ) : null}

      {resultado.hipoteses.length > 0 ? (
        <View style={styles.secao}>
          <ThemedText type="defaultSemiBold">Hipóteses</ThemedText>
          {resultado.hipoteses.map((hipotese, indice) => (
            <View key={`${hipotese.titulo}-${indice}`} style={styles.item}>
              <ThemedText>
                {hipotese.titulo} — confiança {hipotese.nivelConfianca}
              </ThemedText>
              <ThemedText>{hipotese.explicacao}</ThemedText>
            </View>
          ))}
        </View>
      ) : null}

      <SecaoLista
        titulo="Perguntas complementares"
        itens={resultado.perguntasComplementares}
      />

      {resultado.verificacoesSeguras.length > 0 ? (
        <View style={styles.secao}>
          <ThemedText type="defaultSemiBold">Verificações seguras</ThemedText>
          {resultado.verificacoesSeguras.map((verificacao, indice) => (
            <View key={`${verificacao.titulo}-${indice}`} style={styles.item}>
              <ThemedText>{verificacao.titulo}</ThemedText>
              {verificacao.instrucoes.map((instrucao, item) => (
                <ThemedText key={`${instrucao}-${item}`}>• {instrucao}</ThemedText>
              ))}
              {verificacao.requerProfissional ? (
                <ThemedText type="defaultSemiBold">
                  Requer avaliação profissional.
                </ThemedText>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </ThemedView>
  );
}

function SecaoLista({
  titulo,
  itens,
}: Readonly<{ titulo: string; itens: readonly string[] }>) {
  if (itens.length === 0) return null;
  return (
    <View style={styles.secao}>
      <ThemedText type="defaultSemiBold">{titulo}</ThemedText>
      {itens.map((item, indice) => (
        <ThemedText key={`${item}-${indice}`}>• {item}</ThemedText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, borderWidth: 1, gap: 16, padding: 16 },
  secao: { gap: 4 },
  alerta: { borderLeftWidth: 2, paddingLeft: 10 },
  item: { gap: 2, marginTop: 6 },
});
