import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { BotaoMicrofone } from '../../components/BotaoMicrofone';
import { BotaoModoConversa } from '../../components/BotaoModoConversa';
import { RenderizadorDeRespostas } from '../../components/respostas/RenderizadorDeRespostas';
import { useEntradaVoz } from '../../hooks/use-entrada-voz';
import { useIdentidadeUsuario } from '../../contexts/identidade-usuario-context';
import { processarComando } from '../../services/assistente';
import { sintetizadorDeVoz } from '../../services/sintese-voz';
import {
  criarIdSessao,
  OrigemComando,
} from '../../types/ferramentas/contexto-global';
import {
  criarRespostaConversa,
  RespostaAssistente,
} from '../../types/resposta-assistente';
import {
  ErroSinteseInterrompida,
  SintetizadorDeVoz,
} from '../../types/sintetizador-de-voz';

const sintetizador: SintetizadorDeVoz = sintetizadorDeVoz;

export default function HomeScreen() {
  const { identidade } = useIdentidadeUsuario();
  const nomePreferido = identidade?.nomePreferido ?? '';
  const [texto, setTexto] = useState('');
  const [resposta, setResposta] = useState<RespostaAssistente>(
    criarRespostaConversa({
      texto: `Olá ${nomePreferido}, pronto para ajudar.`,
      textoFalado: `Olá ${nomePreferido}, pronto para ajudar.`,
    })
  );
  const execucaoEmAndamentoRef = useRef(false);
  const cancelarFalaAposProcessamentoRef = useRef(false);
  const controladorExecucaoRef = useRef<AbortController | null>(null);
  const [sessaoId] = useState(criarIdSessao);
  const executarComandoRef = useRef<
    (comando: string, origem?: OrigemComando) => Promise<void>
  >(async () => {});

  const entradaVoz = useEntradaVoz({
    sintetizadorDeVoz: sintetizador,
    aoRespostaDoSistema: setResposta,
    aoComandoReconhecido: async (comando) => {
      setTexto(comando);
      await executarComandoRef.current(comando, 'voz');
    },
  });

  const processando = entradaVoz.estado === 'processando';

  useEffect(
    () => () => controladorExecucaoRef.current?.abort(),
    [],
  );

  async function executarComando(
    comando: string,
    origem: OrigemComando = 'texto'
  ) {
    if (execucaoEmAndamentoRef.current) {
      return;
    }

    execucaoEmAndamentoRef.current = true;
    entradaVoz.cancelarEscuta();
    entradaVoz.marcarProcessando();
    const controlador = new AbortController();
    controladorExecucaoRef.current = controlador;

    try {
      await sintetizador.parar();
      const resultado = await processarComando(comando, {
        origem,
        sessaoId,
        sinal: controlador.signal,
      });

      if (
        resultado.tipo === 'diagnostico' &&
        resultado.erro &&
        resultado.falha.codigo === 'CANCELADO'
      ) {
        cancelarFalaAposProcessamentoRef.current = false;
        entradaVoz.marcarOcioso();
        return;
      }

      setResposta(resultado);

      if (!resultado.erro) {
        setTexto('');
      }

      if (cancelarFalaAposProcessamentoRef.current) {
        cancelarFalaAposProcessamentoRef.current = false;
        entradaVoz.marcarOcioso();
        execucaoEmAndamentoRef.current = false;
        return;
      }

      entradaVoz.marcarFalando();

      try {
        await sintetizador.falar(resultado.textoFalado);
        entradaVoz.notificarTtsConcluido();
      } catch (erro) {
        if (erro instanceof ErroSinteseInterrompida) {
          entradaVoz.notificarTtsInterrompido();
        } else {
          setResposta(
            criarRespostaConversa({
              texto: 'Não consegui reproduzir a resposta em voz alta.',
              textoFalado: 'Não consegui reproduzir a resposta em voz alta.',
              erro: true,
            })
          );
          entradaVoz.marcarErro();
        }
      } finally {
        execucaoEmAndamentoRef.current = false;
      }
    } catch (error) {
      console.log('Erro na tela principal:', error);
      setResposta(
        criarRespostaConversa({
          texto: 'Não consegui executar o comando. Tente novamente.',
          textoFalado: 'Não consegui executar o comando. Tente novamente.',
          erro: true,
        })
      );
      entradaVoz.marcarErro();
    } finally {
      if (controladorExecucaoRef.current === controlador) {
        controladorExecucaoRef.current = null;
      }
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
        desabilitado={entradaVoz.modoConversaAtivo}
      />

      <BotaoModoConversa
        ativo={entradaVoz.modoConversaAtivo}
        estado={entradaVoz.estado}
        aoIniciar={entradaVoz.iniciarModoConversa}
        aoEncerrar={() => {
          if (entradaVoz.estado === 'processando') {
            cancelarFalaAposProcessamentoRef.current = true;
            controladorExecucaoRef.current?.abort();
          }
          void entradaVoz.encerrarModoConversa(true);
        }}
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
