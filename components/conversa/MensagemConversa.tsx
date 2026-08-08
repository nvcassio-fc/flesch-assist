import { StyleSheet, View } from 'react-native';

import { RenderizadorDeRespostas } from '../respostas/RenderizadorDeRespostas';
import { ThemedText } from '../themed-text';
import { useThemeColor } from '../../hooks/use-theme-color';
import type { MensagemConversa as Mensagem } from '../../types/conversa/mensagem-conversa';

export function MensagemConversa({ mensagem }: Readonly<{ mensagem: Mensagem }>) {
  const corDestaque = useThemeColor({}, 'tint');
  const corBorda = useThemeColor({}, 'icon');

  if (mensagem.papel === 'assistente') {
    return (
      <View style={styles.assistente} testID="mensagem-assistente">
        <RenderizadorDeRespostas resposta={mensagem.resposta} />
      </View>
    );
  }

  return (
    <View
      style={[styles.usuario, { borderColor: corBorda }]}
      testID="mensagem-usuario"
    >
      <ThemedText style={[styles.rotulo, { color: corDestaque }]} type="defaultSemiBold">
        Você
      </ThemedText>
      <ThemedText>{mensagem.texto}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  assistente: {
    alignSelf: 'stretch',
    maxWidth: '92%',
  },
  usuario: {
    alignSelf: 'flex-end',
    borderRadius: 15,
    borderWidth: 1,
    maxWidth: '88%',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rotulo: {
    marginBottom: 2,
  },
});
