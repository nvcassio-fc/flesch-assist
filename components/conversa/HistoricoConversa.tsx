import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { MensagemConversa as Mensagem } from '../../types/conversa/mensagem-conversa';
import { MensagemConversa } from './MensagemConversa';

export function HistoricoConversa({ mensagens }: Readonly<{ mensagens: readonly Mensagem[] }>) {
  const rolagemRef = useRef<ScrollView>(null);

  useEffect(() => {
    rolagemRef.current?.scrollToEnd({ animated: true });
  }, [mensagens.length]);

  return (
    <ScrollView
      ref={rolagemRef}
      contentContainerStyle={styles.conteudo}
      keyboardShouldPersistTaps="handled"
      style={styles.historico}
      testID="historico-conversa"
    >
      {mensagens.map((mensagem) => (
        <MensagemConversa key={mensagem.id} mensagem={mensagem} />
      ))}
      <View style={styles.espacoFinal} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  historico: { flex: 1 },
  conteudo: { gap: 14, paddingHorizontal: 20, paddingTop: 20 },
  espacoFinal: { height: 4 },
});
