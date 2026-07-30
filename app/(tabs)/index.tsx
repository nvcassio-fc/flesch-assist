import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import * as Speech from 'expo-speech';

import { BotaoMicrofone } from '../../components/BotaoMicrofone';
import { RenderizadorDeRespostas } from '../../components/respostas/RenderizadorDeRespostas';
import { useEntradaVoz } from '../../hooks/use-entrada-voz';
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
  const execucaoEmAndamentoRef = useRef(false);
  const falaAtualRef = useRef(0);
  const executarComandoRef = useRef<
    (comando: string) => Promise<void>
  >(async () => {});

  const entradaVoz = useEntradaVoz({
    interromperFala: async () => {
      falaAtualRef.current += 1;
      await Speech.stop();
    },
    aoRespostaDoSistema: setResposta,
    aoComandoReconhecido: async (comando) => {
      setTexto(comando);
      await executarComandoRef.current(comando);
    },
  });

  const processando = entradaVoz.estado === 'processando';

  async function executarComando(comando: string) {
    if (execucaoEmAndamentoRef.current) {
      return;
    }

    execucaoEmAndamentoRef.current = true;
    entradaVoz.cancelarEscuta();
    entradaVoz.marcarProcessando();
    falaAtualRef.current += 1;

    try {
      await Speech.stop();
      const resultado = await processarComando(comando);

      setResposta(resultado);

      if (!resultado.erro) {
        setTexto('');
      }

      const idFala = falaAtualRef.current + 1;
      falaAtualRef.current = idFala;
      entradaVoz.marcarFalando();

      Speech.speak(resultado.textoFalado, {
        language: 'pt-BR',
        pitch: 0.8,
        rate: 0.9,
        onDone: () => {
          if (falaAtualRef.current === idFala) {
            entradaVoz.marcarOcioso();
          }
        },
        onStopped: () => {
          if (falaAtualRef.current === idFala) {
            entradaVoz.marcarOcioso();
          }
        },
        onError: () => {
          if (falaAtualRef.current !== idFala) {
            return;
          }

          setResposta(
            criarRespostaConversa(
              'Não consegui reproduzir a resposta em voz alta.'
            )
          );
          entradaVoz.marcarErro();
        },
      });
      execucaoEmAndamentoRef.current = false;
    } catch (error) {
      console.log('Erro na tela principal:', error);
      setResposta(
        criarRespostaConversa(
          'Não consegui executar o comando. Tente novamente.'
        )
      );
      entradaVoz.marcarErro();
      execucaoEmAndamentoRef.current = false;
    }
  }

  executarComandoRef.current = executarComando;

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
        onPress={() => executarComando(texto)}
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

      <BotaoMicrofone
        estado={entradaVoz.estado}
        aoPressionar={entradaVoz.iniciarEscuta}
      />

      {entradaVoz.estado === 'escutando' &&
      entradaVoz.transcricaoParcial ? (
        <Text style={styles.transcricaoParcial}>
          Ouvindo: {entradaVoz.transcricaoParcial}
        </Text>
      ) : null}

      <RenderizadorDeRespostas resposta={resposta} />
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

  transcricaoParcial: {
    color: '#FFF',
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
  },

});
