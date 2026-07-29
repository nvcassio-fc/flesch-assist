import { RespostaAgenda } from '../../types/resposta-assistente';

export function adaptarRespostaDaAgenda(texto: string): RespostaAgenda {
  return {
    tipo: 'agenda',
    texto,
    textoFalado: texto,
    erro: texto.toLowerCase().startsWith('não consegui'),
  };
}
