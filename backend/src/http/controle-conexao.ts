import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http';

export type ControleConexao = Readonly<{
  sinal: AbortSignal;
  estaAberta(): boolean;
  foiDesconectada(): boolean;
  limpar(): void;
}>;

export function criarControleConexao(
  requisicao: IncomingMessage,
  resposta: ServerResponse,
): ControleConexao {
  const controlador = new AbortController();
  let desconectada = false;

  const desconectar = () => {
    if (desconectada || resposta.writableEnded) {
      return;
    }
    desconectada = true;
    controlador.abort();
  };
  const aoFecharResposta = () => {
    if (!resposta.writableEnded) {
      desconectar();
    }
  };

  requisicao.once('aborted', desconectar);
  resposta.once('close', aoFecharResposta);

  return {
    sinal: controlador.signal,
    estaAberta() {
      return (
        !desconectada &&
        !requisicao.aborted &&
        !resposta.destroyed &&
        !resposta.writableEnded
      );
    },
    foiDesconectada: () => desconectada,
    limpar() {
      requisicao.removeListener('aborted', desconectar);
      resposta.removeListener('close', aoFecharResposta);
    },
  };
}
