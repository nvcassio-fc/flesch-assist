import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { EstadoVoz } from '../types/estado-voz';

type PropriedadesBotaoMicrofone = {
  estado: EstadoVoz;
  aoPressionar: () => void;
  desabilitado?: boolean;
};

const APRESENTACAO: Record<
  EstadoVoz,
  {
    cor: string;
    icone: keyof typeof Ionicons.glyphMap;
    rotulo: string;
  }
> = {
  ocioso: {
    cor: '#00BFFF',
    icone: 'mic',
    rotulo: 'Falar comando',
  },
  escutando: {
    cor: '#FF4D4D',
    icone: 'stop',
    rotulo: 'Ouvindo… Toque para cancelar',
  },
  processando: {
    cor: '#666',
    icone: 'hourglass',
    rotulo: 'Processando…',
  },
  falando: {
    cor: '#00BFFF',
    icone: 'volume-high',
    rotulo: 'Respondendo…',
  },
  erro: {
    cor: '#FF6B6B',
    icone: 'mic',
    rotulo: 'Tentar novamente',
  },
};

export function BotaoMicrofone({
  estado,
  aoPressionar,
  desabilitado = false,
}: PropriedadesBotaoMicrofone) {
  const apresentacao = APRESENTACAO[estado];
  const botaoDesabilitado =
    desabilitado || estado === 'processando';

  return (
    <TouchableOpacity
      accessibilityLabel={apresentacao.rotulo}
      accessibilityRole="button"
      style={[
        styles.botao,
        { backgroundColor: apresentacao.cor },
        botaoDesabilitado && styles.desabilitado,
      ]}
      onPress={aoPressionar}
      disabled={botaoDesabilitado}
    >
      {estado === 'processando' ? (
        <ActivityIndicator color="#FFF" />
      ) : (
        <Ionicons
          name={apresentacao.icone}
          color="#FFF"
          size={24}
        />
      )}
      <View style={styles.espacoTexto}>
        <Text style={styles.rotulo}>{apresentacao.rotulo}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  botao: {
    alignItems: 'center',
    borderRadius: 15,
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 12,
    padding: 14,
  },

  desabilitado: {
    opacity: 0.65,
  },

  espacoTexto: {
    marginLeft: 10,
  },

  rotulo: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
