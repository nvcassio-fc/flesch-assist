export type TipoRespostaAssistente = 'conversa' | 'agenda';

type RespostaAssistenteBase = {
  texto: string;
  textoFalado: string;
  erro: boolean;
};

export type RespostaConversa = RespostaAssistenteBase & {
  tipo: 'conversa';
};

export type RespostaAgenda = RespostaAssistenteBase & {
  tipo: 'agenda';
};

export type RespostaAssistente = RespostaConversa | RespostaAgenda;

export function criarRespostaConversa(texto: string): RespostaConversa {
  return {
    tipo: 'conversa',
    texto,
    textoFalado: texto,
    erro: texto.toLowerCase().startsWith('não consegui'),
  };
}
