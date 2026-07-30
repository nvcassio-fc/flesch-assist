export type QualidadeVoz = 'padrao' | 'aprimorada';

export type VozDisponivel = {
  identificador: string;
  idioma: string;
  nome: string;
  qualidade: QualidadeVoz;
};

export interface SintetizadorDeVoz {
  falar(texto: string): Promise<void>;
  parar(): Promise<void>;
  estaFalando(): boolean;
  listarVozesDisponiveis?(): Promise<VozDisponivel[]>;
}

export class ErroSinteseInterrompida extends Error {
  constructor() {
    super('A síntese de voz foi interrompida.');
    this.name = 'ErroSinteseInterrompida';
  }
}

export class ErroSinteseVoz extends Error {
  constructor(causa?: unknown) {
    super('Não foi possível concluir a síntese de voz.', {
      cause: causa,
    });
    this.name = 'ErroSinteseVoz';
  }
}
