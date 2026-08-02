import { ComponentType } from 'react';

import {
  CardConversa,
  PropriedadesCardResposta,
} from './CardConversa';
import { CardAgenda } from './CardAgenda';
import { TipoRespostaAssistente } from '../../types/resposta-assistente';
import { CardDiagnostico } from './CardDiagnostico';

export const REGISTRO_DE_CARDS: Partial<
  Record<TipoRespostaAssistente, ComponentType<PropriedadesCardResposta>>
> = {
  agenda: CardAgenda,
  conversa: CardConversa,
  diagnostico: CardDiagnostico,
};

export const CARD_PADRAO = CardConversa;
