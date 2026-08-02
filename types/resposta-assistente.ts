import type { RespostaDiagnostico } from './resposta-diagnostico';

export type TipoRespostaAssistente = 'conversa' | 'agenda' | 'diagnostico';

import {
  EstadoAgenda,
  ItemAgenda,
  OperacaoAgenda,
} from './resultado-agenda';

type RespostaAssistenteBase = {
  // Campo visual da camada atual de apresentação.
  texto: string;
  // Campo falado intermediário. Deve ser sempre definido explicitamente
  // enquanto não existem canais de apresentação independentes.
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

export type RespostaAssistente =
  | RespostaConversa
  | RespostaAgenda
  | RespostaDiagnostico;

type DadosRespostaConversa = {
  texto: string;
  textoFalado: string;
  erro?: boolean;
};

export function criarRespostaConversa({
  texto,
  textoFalado,
  erro = false,
}: DadosRespostaConversa): RespostaConversa {
  return {
    tipo: 'conversa',
    texto,
    textoFalado,
    erro,
  };
}
