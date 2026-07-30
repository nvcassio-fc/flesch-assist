import { SintetizadorDeVoz } from '../../types/sintetizador-de-voz';
import { SintetizadorAndroid } from './sintetizador-android';

export function criarSintetizadorDeVoz(): SintetizadorDeVoz {
  return new SintetizadorAndroid();
}

export const sintetizadorDeVoz: SintetizadorDeVoz =
  criarSintetizadorDeVoz();
