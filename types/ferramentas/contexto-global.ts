export type OrigemComando = 'texto' | 'voz';

export type EstadoConversacional = Readonly<{
  tipo: string;
}>;

export type ContextoGlobal = Readonly<{
  execucaoId: string;
  sessaoId: string;
  textoOriginal: string;
  textoNormalizado: string;
  origem: OrigemComando;
  idioma: 'pt-BR';
  agora: string;
  sinal?: AbortSignal;
  estadoConversacional?: EstadoConversacional;
}>;

type DadosContextoGlobal = {
  textoOriginal: string;
  origem?: OrigemComando;
  sessaoId?: string;
  agora?: string;
  sinal?: AbortSignal;
  estadoConversacional?: EstadoConversacional;
};

type AlteracoesContextoGlobal = Partial<
  Pick<
    ContextoGlobal,
    'textoOriginal' | 'origem' | 'agora' | 'estadoConversacional'
  >
>;

let proximoId = 0;

function criarId(prefixo: string) {
  proximoId += 1;
  return `${prefixo}-${Date.now()}-${proximoId}`;
}

function congelarEstado(
  estado?: EstadoConversacional
): EstadoConversacional | undefined {
  return estado ? Object.freeze({ ...estado }) : undefined;
}

function congelarContexto(
  contexto: ContextoGlobal
): ContextoGlobal {
  return Object.freeze({
    ...contexto,
    estadoConversacional: congelarEstado(
      contexto.estadoConversacional
    ),
  });
}

export function criarIdSessao() {
  return criarId('sessao');
}

export function criarContextoGlobal({
  textoOriginal,
  origem = 'texto',
  sessaoId = criarIdSessao(),
  agora = new Date().toISOString(),
  sinal,
  estadoConversacional,
}: DadosContextoGlobal): ContextoGlobal {
  return congelarContexto({
    execucaoId: criarId('execucao'),
    sessaoId,
    textoOriginal,
    textoNormalizado: textoOriginal.trim().toLowerCase(),
    origem,
    idioma: 'pt-BR',
    agora,
    sinal,
    estadoConversacional,
  });
}

export function transformarContextoGlobal(
  contexto: ContextoGlobal,
  alteracoes: AlteracoesContextoGlobal
): ContextoGlobal {
  const textoOriginal =
    alteracoes.textoOriginal ?? contexto.textoOriginal;

  return congelarContexto({
    ...contexto,
    ...alteracoes,
    textoOriginal,
    textoNormalizado: textoOriginal.trim().toLowerCase(),
  });
}
