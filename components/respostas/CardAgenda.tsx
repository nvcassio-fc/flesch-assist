import { StyleSheet, Text, View } from 'react-native';

import { PropriedadesCardResposta } from './CardConversa';

export function CardAgenda({ resposta }: PropriedadesCardResposta) {
  if (resposta.tipo !== 'agenda') {
    return (
      <View style={styles.resposta}>
        <Text style={styles.textoResposta}>{resposta.texto}</Text>
      </View>
    );
  }

  const mostrarData = resposta.operacao === 'criar';
  const mostrarIndices = resposta.estado === 'selecao';
  const mostrarOutrosEventos =
    resposta.estado === 'nao_encontrado' &&
    resposta.eventos.length > 0;

  return (
    <View style={styles.resposta}>
      {resposta.titulo ? (
        <Text style={styles.titulo}>{resposta.titulo}</Text>
      ) : null}

      {mostrarOutrosEventos ? (
        <Text style={styles.subtitulo}>Outros compromissos do dia:</Text>
      ) : null}

      {resposta.eventos.map((evento, indice) => (
        <View key={`${evento.id}-${evento.inicio}`} style={styles.evento}>
          <Text style={styles.horario}>
            {mostrarIndices ? `${indice + 1}. ` : ''}
            {evento.horario}
          </Text>
          <Text style={styles.separador}> — </Text>
          <Text style={styles.tituloEvento}>{evento.titulo}</Text>
          {mostrarData ? (
            <Text style={styles.data}>
              {new Date(evento.inicio).toLocaleDateString('pt-BR')}
            </Text>
          ) : null}
        </View>
      ))}

      {!resposta.titulo && resposta.eventos.length === 0 ? (
        <Text style={styles.textoResposta}>{resposta.texto}</Text>
      ) : null}

      {resposta.operacao === 'listar' &&
      resposta.estado === 'vazio' ? (
        <Text style={styles.textoResposta}>
          Nenhum compromisso hoje.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  resposta: {
    backgroundColor: '#1A1F25',
    padding: 20,
    borderRadius: 15,
  },

  textoResposta: {
    color: '#FFF',
    fontSize: 16,
  },

  titulo: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },

  subtitulo: {
    color: '#FFF',
    fontSize: 14,
    marginBottom: 8,
  },

  evento: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },

  horario: {
    color: '#00BFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },

  separador: {
    color: '#FFF',
    fontSize: 16,
  },

  tituloEvento: {
    color: '#FFF',
    flexShrink: 1,
    fontSize: 16,
  },

  data: {
    color: '#999',
    flexBasis: '100%',
    fontSize: 14,
    marginTop: 4,
  },
});
