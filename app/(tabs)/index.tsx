import { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import * as Speech from 'expo-speech';

import { RenderizadorDeRespostas } from '../../components/respostas/RenderizadorDeRespostas';
import { processarComando } from '../../services/assistente';
import {
  criarRespostaConversa,
  RespostaAssistente,
} from '../../types/resposta-assistente';

export default function HomeScreen() {
  const [texto, setTexto] = useState('');
  const [resposta, setResposta] = useState<RespostaAssistente>(
    criarRespostaConversa('Olá Cassio, pronto para ajudar.')
  );
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState('');

  async function executarComando() {
    if (processando) {
      return;
    }

    setProcessando(true);
    setErro('');

    try {
      const resultado = await processarComando(texto);

      setResposta(resultado);

      if (resultado.erro) {
        setErro(resultado.texto);
      } else {
        setTexto('');
      }

      await Speech.stop();
      Speech.speak(resultado.textoFalado, {
        language: 'pt-BR',
        pitch: 0.8,
        rate: 0.9,
      });
    } catch (error) {
      console.log('Erro na tela principal:', error);
      setErro('Não consegui executar o comando. Tente novamente.');
    } finally {
      setProcessando(false);
    }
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
        editable={!processando}
      />

      <TouchableOpacity
        style={[styles.botao, processando && styles.botaoDesabilitado]}
        onPress={executarComando}
        disabled={processando}
      >
        {processando ? (
          <View style={styles.conteudoProcessando}>
            <ActivityIndicator color="#000" />
            <Text style={styles.textoBotao}>Processando...</Text>
          </View>
        ) : (
          <Text style={styles.textoBotao}>Executar</Text>
        )}
      </TouchableOpacity>

      <RenderizadorDeRespostas resposta={resposta} erroExterno={erro} />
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
    marginBottom: 12,
  },

  botaoDesabilitado: {
    opacity: 0.65,
  },

  conteudoProcessando: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  textoBotao: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 18,
  },

});
