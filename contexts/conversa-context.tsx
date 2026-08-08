import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import { useIdentidadeUsuario } from './identidade-usuario-context';
import { processarTurnoConversacional } from '../services/assistente';
import {
  adicionarRespostaDoSistema,
  cancelarTurno,
  concluirTurno,
  criarEstadoConversa,
  iniciarTurno,
} from '../services/conversa/estado-conversa';
import type { EstadoConversa } from '../types/conversa/estado-conversa';
import type { OrigemComando } from '../types/ferramentas/contexto-global';
import { criarIdSessao } from '../types/ferramentas/contexto-global';
import {
  criarRespostaConversa,
  type RespostaAssistente,
} from '../types/resposta-assistente';

type ResultadoEnvio = Readonly<{
  resposta: RespostaAssistente | null;
  aceita: boolean;
}>;

type ContextoConversa = Readonly<{
  estado: EstadoConversa;
  enviarMensagem(texto: string, origem?: OrigemComando): Promise<ResultadoEnvio>;
  cancelarProcessamento(): void;
  adicionarRespostaSistema(resposta: RespostaAssistente): void;
}>;

const Contexto = createContext<ContextoConversa | null>(null);

export function ProvedorConversa({ children }: PropsWithChildren) {
  const { identidade } = useIdentidadeUsuario();
  const nome = identidade?.nomePreferido ?? '';
  const [estado, definirEstado] = useState(() =>
    criarEstadoConversa(
      criarRespostaConversa({
        texto: `Olá ${nome}, pronto para ajudar.`,
        textoFalado: `Olá ${nome}, pronto para ajudar.`,
      })
    )
  );
  const estadoRef = useRef(estado);
  const sessaoIdRef = useRef(criarIdSessao());
  const controladorRef = useRef<AbortController | null>(null);

  const atualizarEstado = useCallback(
    (transformar: (atual: EstadoConversa) => EstadoConversa) => {
      const proximo = transformar(estadoRef.current);
      estadoRef.current = proximo;
      definirEstado(proximo);
      return proximo;
    },
    []
  );

  const enviarMensagem = useCallback(
    async (texto: string, origem: OrigemComando = 'texto'): Promise<ResultadoEnvio> => {
      const comando = texto.trim();
      if (!comando || estadoRef.current.turnoAtivo) {
        return { resposta: null, aceita: false };
      }

      const iniciado = atualizarEstado((atual) => iniciarTurno(atual, comando, origem));
      const turno = iniciado.turnoAtivo;
      if (!turno) return { resposta: null, aceita: false };

      const controlador = new AbortController();
      controladorRef.current = controlador;

      try {
        const resultado = await processarTurnoConversacional(comando, {
          origem,
          sessaoId: sessaoIdRef.current,
          sinal: controlador.signal,
        });
        if (controlador.signal.aborted) {
          atualizarEstado((atual) => cancelarTurno(atual, turno.id, turno.geracao));
          return { resposta: null, aceita: true };
        }

        const concluido = atualizarEstado((atual) =>
          concluirTurno(
            atual,
            turno.id,
            turno.geracao,
            resultado.resposta,
            undefined,
            resultado.eventos
          )
        );
        const respostaAceita = concluido !== iniciado && !concluido.turnoAtivo;
        return { resposta: respostaAceita ? resultado.resposta : null, aceita: true };
      } catch (erro) {
        atualizarEstado((atual) => cancelarTurno(atual, turno.id, turno.geracao));
        throw erro;
      } finally {
        if (controladorRef.current === controlador) controladorRef.current = null;
      }
    },
    [atualizarEstado]
  );

  const cancelarProcessamento = useCallback(() => {
    controladorRef.current?.abort();
    const turno = estadoRef.current.turnoAtivo;
    if (turno) {
      atualizarEstado((atual) => cancelarTurno(atual, turno.id, turno.geracao));
    }
  }, [atualizarEstado]);

  const adicionarRespostaSistema = useCallback(
    (resposta: RespostaAssistente) => {
      atualizarEstado((atual) => adicionarRespostaDoSistema(atual, resposta));
    },
    [atualizarEstado]
  );

  useEffect(() => () => controladorRef.current?.abort(), []);

  const valor = useMemo(
    () => ({ estado, enviarMensagem, cancelarProcessamento, adicionarRespostaSistema }),
    [adicionarRespostaSistema, cancelarProcessamento, enviarMensagem, estado]
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useConversa() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('useConversa deve ser usado dentro de ProvedorConversa.');
  return contexto;
}
