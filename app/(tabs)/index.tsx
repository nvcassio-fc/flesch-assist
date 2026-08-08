import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { BotaoMicrofone } from '../../components/BotaoMicrofone';
import { BotaoModoConversa } from '../../components/BotaoModoConversa';
import { HistoricoConversa } from '../../components/conversa/HistoricoConversa';
import { ThemedText } from '../../components/themed-text';
import { ThemedView } from '../../components/themed-view';
import { useConversa } from '../../contexts/conversa-context';
import { useEntradaVoz } from '../../hooks/use-entrada-voz';
import { useThemeColor } from '../../hooks/use-theme-color';
import { sintetizadorDeVoz } from '../../services/sintese-voz';
import type { OrigemComando } from '../../types/ferramentas/contexto-global';
import { criarRespostaConversa } from '../../types/resposta-assistente';
import {
  ErroSinteseInterrompida,
  type SintetizadorDeVoz,
} from '../../types/sintetizador-de-voz';

const sintetizador: SintetizadorDeVoz = sintetizadorDeVoz;

export default function HomeScreen() {
  const { estado, enviarMensagem, cancelarProcessamento, adicionarRespostaSistema } = useConversa();
  const [texto, setTexto] = useState('');
  const execucaoEmAndamentoRef = useRef(false);
  const cancelarFalaAposProcessamentoRef = useRef(false);
  const executarComandoRef = useRef<
    (comando: string, origem?: OrigemComando) => Promise<void>
  >(async () => {});
  const corBorda = useThemeColor({}, 'icon');
  const corDestaque = useThemeColor({}, 'tint');
  const corTexto = useThemeColor({}, 'text');
  const corFundo = useThemeColor({}, 'background');

  const entradaVoz = useEntradaVoz({
    sintetizadorDeVoz: sintetizador,
    aoRespostaDoSistema: adicionarRespostaSistema,
    aoComandoReconhecido: async (comando) => {
      setTexto(comando);
      await executarComandoRef.current(comando, 'voz');
    },
  });

  const processando = entradaVoz.estado === 'processando' || estado.turnoAtivo !== null;

  useEffect(() => () => cancelarProcessamento(), [cancelarProcessamento]);

  async function executarComando(comando: string, origem: OrigemComando = 'texto') {
    if (execucaoEmAndamentoRef.current || !comando.trim()) return;

    execucaoEmAndamentoRef.current = true;
    entradaVoz.cancelarEscuta();
    entradaVoz.marcarProcessando();

    try {
      await sintetizador.parar();
      const resultado = await enviarMensagem(comando, origem);
      if (!resultado.aceita || !resultado.resposta) {
        cancelarFalaAposProcessamentoRef.current = false;
        entradaVoz.marcarOcioso();
        return;
      }

      if (!resultado.resposta.erro) setTexto('');
      if (cancelarFalaAposProcessamentoRef.current) {
        cancelarFalaAposProcessamentoRef.current = false;
        entradaVoz.marcarOcioso();
        return;
      }

      entradaVoz.marcarFalando();
      try {
        await sintetizador.falar(resultado.resposta.textoFalado);
        entradaVoz.notificarTtsConcluido();
      } catch (erro) {
        if (erro instanceof ErroSinteseInterrompida) {
          entradaVoz.notificarTtsInterrompido();
        } else {
          adicionarRespostaSistema(
            criarRespostaConversa({
              texto: 'Não consegui reproduzir a resposta em voz alta.',
              textoFalado: 'Não consegui reproduzir a resposta em voz alta.',
              erro: true,
            })
          );
          entradaVoz.marcarErro();
        }
      }
    } catch (erro) {
      console.log('Erro na tela principal:', erro);
      adicionarRespostaSistema(
        criarRespostaConversa({
          texto: 'Não consegui executar o comando. Tente novamente.',
          textoFalado: 'Não consegui executar o comando. Tente novamente.',
          erro: true,
        })
      );
      entradaVoz.marcarErro();
    } finally {
      execucaoEmAndamentoRef.current = false;
    }
  }

  executarComandoRef.current = executarComando;

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View style={[styles.cabecalho, { borderBottomColor: corBorda }]}>
          <ThemedText type="title">Flesch Assist</ThemedText>
          <ThemedText>Seu assistente pessoal automotivo</ThemedText>
        </View>

        <HistoricoConversa mensagens={estado.mensagens} />

        {entradaVoz.estado === 'escutando' && entradaVoz.transcricaoParcial ? (
          <ThemedText style={styles.transcricaoParcial}>
            Ouvindo: {entradaVoz.transcricaoParcial}
          </ThemedText>
        ) : null}

        <View style={[styles.compositor, { borderTopColor: corBorda }]}>
          <TextInput
            accessibilityLabel="Mensagem"
            multiline
            placeholder="Digite uma mensagem..."
            placeholderTextColor={corBorda}
            style={[styles.input, { borderColor: corBorda, color: corTexto, backgroundColor: corFundo }]}
            value={texto}
            onChangeText={setTexto}
            editable={!processando}
          />
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.botao, { borderColor: corDestaque }, processando && styles.desabilitado]}
            onPress={() => void executarComando(texto)}
            disabled={processando || !texto.trim()}
          >
            {processando ? <ActivityIndicator color={corDestaque} /> : <ThemedText type="defaultSemiBold">Enviar</ThemedText>}
          </TouchableOpacity>
        </View>

        <View style={styles.controlesVoz}>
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
              if (estado.turnoAtivo) {
                cancelarFalaAposProcessamentoRef.current = true;
                cancelarProcessamento();
              }
              void entradaVoz.encerrarModoConversa(true);
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  cabecalho: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingBottom: 12, paddingTop: 12 },
  compositor: { alignItems: 'flex-end', borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 10, padding: 12 },
  input: { borderRadius: 16, borderWidth: 1, flex: 1, fontSize: 16, maxHeight: 110, minHeight: 48, paddingHorizontal: 14, paddingVertical: 12 },
  botao: { alignItems: 'center', borderRadius: 16, borderWidth: 1, justifyContent: 'center', minHeight: 48, minWidth: 70, paddingHorizontal: 12 },
  desabilitado: { opacity: 0.55 },
  controlesVoz: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', paddingBottom: 10, paddingHorizontal: 12 },
  transcricaoParcial: { paddingHorizontal: 20, paddingVertical: 6, textAlign: 'center' },
});
