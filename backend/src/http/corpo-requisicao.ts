import type { IncomingMessage } from 'node:http';

export type ResultadoLeituraCorpo =
  | Readonly<{
      tipo: 'corpo';
      texto: string;
      bytes: number;
    }>
  | Readonly<{
      tipo: 'excessivo';
      bytes: number;
    }>;

export class ErroLeituraCorpo extends Error {
  constructor() {
    super('Não foi possível ler o corpo da requisição.');
    this.name = 'ErroLeituraCorpo';
  }
}

export function lerCorpoLimitado(
  requisicao: IncomingMessage,
  limiteBytes: number,
): Promise<ResultadoLeituraCorpo> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let bytes = 0;
    let finalizado = false;

    const limpar = () => {
      requisicao.removeListener('data', aoReceberDados);
      requisicao.removeListener('end', aoEncerrar);
      requisicao.removeListener('aborted', aoAbortar);
      requisicao.removeListener('error', aoFalhar);
    };
    const finalizar = (resultado: ResultadoLeituraCorpo) => {
      if (finalizado) {
        return;
      }
      finalizado = true;
      limpar();
      resolve(resultado);
    };
    const aoReceberDados = (parte: Buffer | string) => {
      const buffer = Buffer.isBuffer(parte)
        ? parte
        : Buffer.from(parte);
      bytes += buffer.byteLength;
      if (bytes > limiteBytes) {
        requisicao.resume();
        finalizar({ tipo: 'excessivo', bytes });
        return;
      }
      partes.push(buffer);
    };
    const aoEncerrar = () =>
      finalizar({
        tipo: 'corpo',
        texto: Buffer.concat(partes).toString('utf8'),
        bytes,
      });
    const aoAbortar = () => {
      if (!finalizado) {
        finalizado = true;
        limpar();
        reject(new ErroLeituraCorpo());
      }
    };
    const aoFalhar = () => aoAbortar();

    requisicao.on('data', aoReceberDados);
    requisicao.once('end', aoEncerrar);
    requisicao.once('aborted', aoAbortar);
    requisicao.once('error', aoFalhar);
  });
}
