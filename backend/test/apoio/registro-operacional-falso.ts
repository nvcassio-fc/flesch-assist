import type {
  EventoOperacionalBackend,
  RegistroOperacional,
} from '../../src/observabilidade/registro-operacional';

export class RegistroOperacionalFalso
  implements RegistroOperacional
{
  readonly eventos: EventoOperacionalBackend[] = [];

  registrar(evento: EventoOperacionalBackend) {
    this.eventos.push(evento);
  }
}
