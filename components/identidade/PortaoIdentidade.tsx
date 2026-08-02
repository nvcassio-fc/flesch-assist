import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useIdentidadeUsuario } from '@/contexts/identidade-usuario-context';
import { useThemeColor } from '@/hooks/use-theme-color';

export function PortaoIdentidade({ children }: { children: ReactNode }) {
  const { estado, interacao, tentarNovamente } = useIdentidadeUsuario();
  const tint = useThemeColor({}, 'tint');
  const background = useThemeColor({}, 'background');
  if (estado === 'carregando') {
    return <ThemedView style={styles.tela}><ActivityIndicator color={tint} size="large" /></ThemedView>;
  }
  if (estado === 'falha_local') {
    return (
      <ThemedView style={styles.tela}>
        <ThemedText style={styles.mensagem}>Não foi possível carregar seus dados locais.</ThemedText>
        <Pressable style={[styles.botao, { backgroundColor: tint }]} onPress={() => void tentarNovamente()}>
          <ThemedText style={[styles.textoBotao, { color: background }]}>Tentar novamente</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }
  if (estado === 'interacao_necessaria') return interacao;
  return children;
}

const styles = StyleSheet.create({
  tela: { alignItems: 'center', flex: 1, gap: 20, justifyContent: 'center', padding: 24 },
  mensagem: { fontSize: 16, textAlign: 'center' },
  botao: { borderRadius: 10, padding: 14 },
  textoBotao: { fontWeight: '700' },
});
