import { StyleSheet, Text, View } from 'react-native';

import { RespostaAssistente } from '../../types/resposta-assistente';

export type PropriedadesCardResposta = {
  resposta: RespostaAssistente;
};

export function CardConversa({ resposta }: PropriedadesCardResposta) {
  return (
    <View style={styles.resposta}>
      <Text style={styles.textoResposta}>{resposta.texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  resposta: {
    backgroundColor: '#1A1F25',
    padding: 20,
    borderRadius: 15,
  },

  textoResposta: {
    color: '#FFF',
    fontSize: 16,
  },
});
