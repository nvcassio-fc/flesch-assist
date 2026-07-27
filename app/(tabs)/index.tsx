import { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import * as Speech from 'expo-speech';

import { processarComando } from '../../services/assistente';

export default function HomeScreen() {
  const [texto, setTexto] = useState('');
  const [resposta, setResposta] = useState(
    'Olá Cassio, pronto para ajudar.'
  );

  async function executarComando() {
    const resultado = await processarComando(texto);

    setResposta(resultado);

    Speech.speak(resultado, {
      language: 'pt-BR',
      pitch: 0.8,
      rate: 0.9,
    });
  }

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Flesch Assist</Text>

      <Text style={styles.subtitulo}>
        Seu assistente pessoal automotivo
      </Text>

      <TextInput
        placeholder="Digite um comando..."
        placeholderTextColor="#999"
        style={styles.input}
        value={texto}
        onChangeText={setTexto}
      />

      <TouchableOpacity
        style={styles.botao}
        onPress={executarComando}
      >
        <Text style={styles.textoBotao}>Executar</Text>
      </TouchableOpacity>

      <View style={styles.resposta}>
        <Text style={styles.textoResposta}>{resposta}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F14',
    justifyContent: 'center',
    padding: 20,
  },

  titulo: {
    color: '#00BFFF',
    fontSize: 34,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },

  subtitulo: {
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 40,
    fontSize: 16,
  },

  input: {
    backgroundColor: '#1A1F25',
    color: '#FFF',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
    fontSize: 16,
  },

  botao: {
    backgroundColor: '#00BFFF',
    padding: 18,
    borderRadius: 15,
    alignItems: 'center',
    marginBottom: 30,
  },

  textoBotao: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 18,
  },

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