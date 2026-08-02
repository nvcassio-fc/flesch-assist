import { randomUUID } from 'node:crypto';

export type CriadorRequestId = () => string;

export const criarRequestId: CriadorRequestId = () => randomUUID();
