import { randomUUID } from 'node:crypto';

export type CriadorIdCorrelacao = () => string;

export const criarIdCorrelacao: CriadorIdCorrelacao = () =>
  randomUUID();
