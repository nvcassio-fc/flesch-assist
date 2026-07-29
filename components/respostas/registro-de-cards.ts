import { ComponentType } from 'react';

import {
  CardConversa,
  PropriedadesCardResposta,
} from './CardConversa';
import { CardAgenda } from './CardAgenda';
import { TipoRespostaAssistente } from '../../types/resposta-assistente';

export const REGISTRO_DE_CARDS: Partial<
  Record<TipoRespostaAssistente, ComponentType<PropriedadesCardResposta>>
> = {
  agenda: CardAgenda,
  conversa: CardConversa,
};

export const CARD_PADRAO = CardConversa;
