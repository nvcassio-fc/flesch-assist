import { Ionicons } from '@expo/vector-icons';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';

import { EstadoVoz } from '../types/estado-voz';

type PropriedadesBotaoModoConversa = {
  ativo: boolean;
  estado: EstadoVoz;
  aoIniciar: () => void;
  aoEncerrar: () => void;
};

const ROTULOS_ATIVOS: Record<EstadoVoz, string> = {
  ocioso: 'Conversa ativa — aguardando',
  escutando: 'Conversa ativa — ouvindo',
  processando: 'Conversa ativa — processando',
  falando: 'Conversa ativa — respondendo',
  erro: 'Conversa ativa — erro',
};

export function BotaoModoConversa({
  ativo,
  estado,
  aoIniciar,
  aoEncerrar,
}: PropriedadesBotaoModoConversa) {
  const rotulo = ativo
    ? ROTULOS_ATIVOS[estado]
    : 'Iniciar modo conversa';

  return (
    <TouchableOpacity
      accessibilityLabel={
        ativo ? `${rotulo}. Toque para encerrar` : rotulo
      }
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      style={[styles.botao, ativo && styles.botaoAtivo]}
      onPress={ativo ? aoEncerrar : aoIniciar}
    >
      <Ionicons
        name={ativo ? 'chatbubbles' : 'chatbubbles-outline'}
        color={ativo ? '#FFF' : '#00BFFF'}
        size={22}
      />
      <Text style={[styles.rotulo, ativo && styles.rotuloAtivo]}>
        {ativo ? `${rotulo} · Encerrar` : rotulo}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  botao: {
    alignItems: 'center',
    backgroundColor: '#1A1F25',
    borderColor: '#00BFFF',
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 12,
    padding: 13,
  },

  botaoAtivo: {
    backgroundColor: '#12617A',
    borderColor: '#7BE1FF',
  },

  rotulo: {
    color: '#00BFFF',
    fontSize: 15,
    fontWeight: 'bold',
    marginLeft: 10,
  },

  rotuloAtivo: {
    color: '#FFF',
  },
});
