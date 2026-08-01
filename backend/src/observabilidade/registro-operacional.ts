export type EventoOperacionalBackend = Readonly<{
  tipo:
    | 'requisicao_concluida'
    | 'requisicao_cancelada'
    | 'falha_interna';
  idCorrelacao: string;
  metodo: string;
  rota: string;
  duracaoMs: number;
  statusHttp?: number;
  codigoErro?: string;
  bytesRecebidos?: number;
}>;

export interface RegistroOperacional {
  registrar(evento: EventoOperacionalBackend): void;
}

export const registroOperacionalNulo: RegistroOperacional = {
  registrar() {},
};
