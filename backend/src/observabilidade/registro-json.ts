import type { EventoOperacionalBackend, RegistroOperacional } from './registro-operacional';

export class RegistroOperacionalJson implements RegistroOperacional {
  constructor(private readonly escrever: (linha: string) => void = (linha) => process.stdout.write(`${linha}\n`)) {}
  registrar(evento: EventoOperacionalBackend) {
    this.escrever(JSON.stringify({ timestamp: new Date().toISOString(), nivel: evento.tipo === 'falha_interna' ? 'error' : 'info', evento: evento.tipo, servico: 'flesch-assist-backend', ...evento }));
  }
}
