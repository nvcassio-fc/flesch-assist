import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useThemeColor } from '@/hooks/use-theme-color';
import { TAMANHO_MAXIMO_NOME_PREFERIDO } from '@/services/identidade/validacao-identidade-local';

export function ColetaNomePreferido({ aoConfirmar }: Readonly<{ aoConfirmar(nomePreferido: string): Promise<void> }>) {
  const [nome, setNome] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const tint = useThemeColor({}, 'tint');
  const icon = useThemeColor({}, 'icon');
  const nomeValido = nome.trim().length > 0;
  async function confirmar() {
    if (!nomeValido || salvando) return;
    setErro(null);
    setSalvando(true);
    try { await aoConfirmar(nome); }
    catch { setErro('Não foi possível salvar o nome. Tente novamente.'); }
    finally { setSalvando(false); }
  }
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.tela, { backgroundColor: background }]}>
      <ThemedView style={styles.conteudo}>
        <ThemedText style={styles.titulo}>Como você prefere ser chamado?</ThemedText>
        <ThemedText style={styles.descricao}>O nome ficará salvo somente neste dispositivo durante o desenvolvimento.</ThemedText>
        <TextInput accessibilityLabel="Nome preferido" autoCapitalize="words" autoCorrect={false} editable={!salvando} maxLength={TAMANHO_MAXIMO_NOME_PREFERIDO} onChangeText={setNome} onSubmitEditing={() => void confirmar()} placeholder="Seu nome" placeholderTextColor={icon} returnKeyType="done" style={[styles.input, { backgroundColor: background, borderColor: icon, color: text }]} value={nome} />
        {erro ? <ThemedText style={[styles.erro, { color: tint }]}>{erro}</ThemedText> : null}
        <Pressable accessibilityRole="button" disabled={!nomeValido || salvando} onPress={() => void confirmar()} style={({ pressed }) => [styles.botao, { backgroundColor: tint }, (!nomeValido || salvando) && styles.botaoDesabilitado, pressed && styles.botaoPressionado]}>
          {salvando ? <ActivityIndicator color={background} /> : <ThemedText style={[styles.textoBotao, { color: background }]}>Continuar</ThemedText>}
        </Pressable>
      </ThemedView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, justifyContent: 'center' },
  conteudo: { padding: 24, gap: 16 },
  titulo: { fontSize: 28, fontWeight: '700' },
  descricao: { fontSize: 16, lineHeight: 23 },
  input: { borderRadius: 12, borderWidth: 1, fontSize: 18, padding: 16 },
  erro: { fontSize: 14 },
  botao: { alignItems: 'center', borderRadius: 12, minHeight: 54, justifyContent: 'center', padding: 14 },
  botaoDesabilitado: { opacity: 0.45 },
  botaoPressionado: { opacity: 0.8 },
  textoBotao: { fontSize: 17, fontWeight: '700' },
});
