import { StyleSheet, Text } from 'react-native';

import { RespostaAssistente } from '../../types/resposta-assistente';
import {
  CARD_PADRAO,
  REGISTRO_DE_CARDS,
} from './registro-de-cards';

type PropriedadesRenderizadorDeRespostas = {
  resposta: RespostaAssistente;
  erroExterno?: string;
};

export function RenderizadorDeRespostas({
  resposta,
  erroExterno,
}: PropriedadesRenderizadorDeRespostas) {
  const Card = REGISTRO_DE_CARDS[resposta.tipo] ?? CARD_PADRAO;
  const mensagemDeErro = erroExterno || (
    resposta.erro ? resposta.texto : ''
  );

  return (
    <>
      {mensagemDeErro ? (
        <Text style={styles.textoErro}>{mensagemDeErro}</Text>
      ) : null}
      <Card resposta={resposta} />
    </>
  );
}

const styles = StyleSheet.create({
  textoErro: {
    color: '#FF6B6B',
    fontSize: 14,
    marginBottom: 18,
    textAlign: 'center',
  },
});
