export type TipoRespostaAssistente = 'conversa' | 'agenda';

import {
  EstadoAgenda,
  ItemAgenda,
  OperacaoAgenda,
} from './resultado-agenda';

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
  operacao: OperacaoAgenda;
  estado: EstadoAgenda;
  titulo?: string;
  eventos: ItemAgenda[];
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
