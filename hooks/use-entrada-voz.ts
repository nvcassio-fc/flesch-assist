import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

import {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

import {
  assinarEventosDeReconhecimento,
  cancelarReconhecimentoDeVoz,
  consultarPermissaoDeVoz,
  iniciarReconhecimentoDeVoz,
  pararReconhecimentoDeVoz,
  reconhecimentoDeVozDisponivel,
  solicitarPermissaoDeVoz,
} from '../services/reconhecimento-voz';
import {
  criarRespostaConversa,
  RespostaAssistente,
} from '../types/resposta-assistente';
import { SintetizadorDeVoz } from '../types/sintetizador-de-voz';
import { EstadoVoz } from '../types/estado-voz';

export const INTERVALO_REABERTURA_CONVERSA_MS = 700;
export const INTERVALO_RECUPERACAO_SILENCIO_MS = 1200;
export const MAXIMO_SILENCIOS_CONSECUTIVOS = 2;

type OpcoesEntradaVoz = {
  aoComandoReconhecido: (comando: string) => Promise<void>;
  aoRespostaDoSistema: (resposta: RespostaAssistente) => void;
  sintetizadorDeVoz: SintetizadorDeVoz;
};

type ContextoResultadoFinal = {
  sessaoDoEvento: number;
  sessaoAtiva: number | null;
  sessaoIniciada: number | null;
  resultadoEnviado: boolean;
  evento: ExpoSpeechRecognitionResultEvent;
};

type MotivoReinicio = 'tts-concluido' | 'silencio';

export type EstadoPermissaoVoz = 'autorizada' | 'negada' | 'bloqueada';

type DependenciasPermissaoVoz = {
  consultar: typeof consultarPermissaoDeVoz;
  solicitar: typeof solicitarPermissaoDeVoz;
};

export async function resolverPermissaoDeVoz(
  dependencias: DependenciasPermissaoVoz = {
    consultar: consultarPermissaoDeVoz,
    solicitar: solicitarPermissaoDeVoz,
  }
): Promise<EstadoPermissaoVoz> {
  const permissaoAtual = await dependencias.consultar();

  if (permissaoAtual.granted) {
    return 'autorizada';
  }

  if (!permissaoAtual.canAskAgain) {
    return 'bloqueada';
  }

  const permissaoSolicitada = await dependencias.solicitar();

  // O resultado da solicitação é a fonte primária após o diálogo nativo.
  if (permissaoSolicitada.granted) {
    return 'autorizada';
  }

  // Alguns aparelhos atualizam o estado nativo antes de refletir a concessão
  // no retorno da solicitação. Reconsultamos uma vez, sem abrir outro diálogo.
  const permissaoConfirmada = await dependencias.consultar();

  if (permissaoConfirmada.granted) {
    return 'autorizada';
  }

  return !permissaoSolicitada.canAskAgain || !permissaoConfirmada.canAskAgain
    ? 'bloqueada'
    : 'negada';
}

export function obterTranscricaoFinalAceita({
  sessaoDoEvento,
  sessaoAtiva,
  sessaoIniciada,
  resultadoEnviado,
  evento,
}: ContextoResultadoFinal) {
  if (
    sessaoDoEvento !== sessaoAtiva ||
    sessaoDoEvento !== sessaoIniciada ||
    resultadoEnviado ||
    !evento.isFinal
  ) {
    return null;
  }

  return evento.results[0]?.transcript?.trim() || null;
}

export function erroEhCancelamentoVoluntario(
  evento: ExpoSpeechRecognitionErrorEvent
) {
  return evento.error === 'aborted';
}

export function erroEhAusenciaDeFala(
  evento: ExpoSpeechRecognitionErrorEvent
) {
  return (
    evento.error === 'no-speech' ||
    evento.error === 'speech-timeout'
  );
}

export function deveReiniciarConversa({
  modoConversaAtivo,
  componenteMontado,
  aplicativoAtivo,
  geracaoEsperada,
  geracaoAtual,
  estado,
  sessaoAtiva,
}: {
  modoConversaAtivo: boolean;
  componenteMontado: boolean;
  aplicativoAtivo: boolean;
  geracaoEsperada: number;
  geracaoAtual: number;
  estado: EstadoVoz;
  sessaoAtiva: number | null;
}) {
  return (
    modoConversaAtivo &&
    componenteMontado &&
    aplicativoAtivo &&
    geracaoEsperada === geracaoAtual &&
    estado === 'ocioso' &&
    sessaoAtiva === null
  );
}

function respostaDePermissao(
  estadoPermissao: Exclude<EstadoPermissaoVoz, 'autorizada'>
) {
  const texto =
    estadoPermissao === 'negada'
      ? 'Não consegui acessar o microfone. Autorize a permissão para usar comandos de voz.'
      : 'Não consegui acessar o microfone. Ative a permissão manualmente nas configurações do Android.';

  return criarRespostaConversa({
    texto,
    textoFalado: texto,
    erro: true,
  });
}

function respostaDeAusenciaDeFala(modoConversaAtivo: boolean) {
  const texto = modoConversaAtivo
    ? 'Não consegui ouvir um comando. O modo conversa foi encerrado para evitar novas tentativas automáticas.'
    : 'Não consegui ouvir um comando. Toque no microfone para tentar novamente.';

  return criarRespostaConversa({
    texto,
    textoFalado: modoConversaAtivo
      ? 'Não ouvi um comando. Encerrei o modo conversa.'
      : 'Não ouvi um comando. Toque no microfone para tentar novamente.',
  });
}

function respostaDeFalhaNoReconhecimento() {
  return criarRespostaConversa({
    texto: 'Não consegui reconhecer sua fala. Tente novamente.',
    textoFalado: 'Não consegui reconhecer sua fala. Tente novamente.',
    erro: true,
  });
}

function respostaDeServicoIndisponivel() {
  return criarRespostaConversa({
    texto: 'Não consegui iniciar o reconhecimento de voz neste aparelho.',
    textoFalado: 'O reconhecimento de voz não está disponível neste aparelho.',
    erro: true,
  });
}

export function useEntradaVoz({
  aoComandoReconhecido,
  aoRespostaDoSistema,
  sintetizadorDeVoz,
}: OpcoesEntradaVoz) {
  const [estado, setEstado] = useState<EstadoVoz>('ocioso');
  const [modoConversaAtivo, setModoConversaAtivo] = useState(false);
  const [transcricaoParcial, setTranscricaoParcial] = useState('');

  const estadoRef = useRef<EstadoVoz>('ocioso');
  const modoConversaAtivoRef = useRef(false);
  const montadoRef = useRef(true);
  const aplicativoAtivoRef = useRef(true);
  const proximaSessaoRef = useRef(0);
  const sessaoAtivaRef = useRef<number | null>(null);
  const sessaoIniciadaRef = useRef<number | null>(null);
  const resultadoEnviadoRef = useRef(false);
  const geracaoConversaRef = useRef(0);
  const silenciosConsecutivosRef = useRef(0);
  const timerReaberturaRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const cancelarInscricoesRef = useRef<(() => void) | null>(null);
  const iniciarEscutaInternaRef = useRef<
    (interromperTts: boolean) => Promise<void>
  >(async () => {});
  const callbacksRef = useRef({
    aoComandoReconhecido,
    aoRespostaDoSistema,
    sintetizadorDeVoz,
  });

  callbacksRef.current = {
    aoComandoReconhecido,
    aoRespostaDoSistema,
    sintetizadorDeVoz,
  };

  const atualizarEstado = useCallback((novoEstado: EstadoVoz) => {
    estadoRef.current = novoEstado;
    if (montadoRef.current) {
      setEstado(novoEstado);
    }
  }, []);

  const atualizarModoConversa = useCallback((ativo: boolean) => {
    modoConversaAtivoRef.current = ativo;
    if (montadoRef.current) {
      setModoConversaAtivo(ativo);
    }
  }, []);

  const cancelarTimerReabertura = useCallback(() => {
    if (timerReaberturaRef.current !== null) {
      clearTimeout(timerReaberturaRef.current);
      timerReaberturaRef.current = null;
    }
  }, []);

  const removerListeners = useCallback(() => {
    cancelarInscricoesRef.current?.();
    cancelarInscricoesRef.current = null;
  }, []);

  const invalidarSessao = useCallback(
    (sessao: number, limparTranscricao = true) => {
      if (sessaoAtivaRef.current !== sessao) {
        return false;
      }

      sessaoAtivaRef.current = null;
      sessaoIniciadaRef.current = null;
      removerListeners();

      if (limparTranscricao && montadoRef.current) {
        setTranscricaoParcial('');
      }

      return true;
    },
    [removerListeners]
  );

  const desativarModoConversa = useCallback(() => {
    geracaoConversaRef.current += 1;
    cancelarTimerReabertura();
    silenciosConsecutivosRef.current = 0;
    atualizarModoConversa(false);
  }, [atualizarModoConversa, cancelarTimerReabertura]);

  const agendarReinicio = useCallback(
    (motivo: MotivoReinicio) => {
      cancelarTimerReabertura();
      atualizarEstado('ocioso');

      const geracaoEsperada = geracaoConversaRef.current;
      const intervalo =
        motivo === 'silencio'
          ? INTERVALO_RECUPERACAO_SILENCIO_MS
          : INTERVALO_REABERTURA_CONVERSA_MS;

      timerReaberturaRef.current = setTimeout(() => {
        timerReaberturaRef.current = null;

        if (
          !deveReiniciarConversa({
            modoConversaAtivo: modoConversaAtivoRef.current,
            componenteMontado: montadoRef.current,
            aplicativoAtivo: aplicativoAtivoRef.current,
            geracaoEsperada,
            geracaoAtual: geracaoConversaRef.current,
            estado: estadoRef.current,
            sessaoAtiva: sessaoAtivaRef.current,
          })
        ) {
          return;
        }

        void iniciarEscutaInternaRef.current(false);
      }, intervalo);
    },
    [atualizarEstado, cancelarTimerReabertura]
  );

  const apresentarAusenciaDeFala = useCallback(
    (sessao: number) => {
      if (!invalidarSessao(sessao)) {
        return;
      }

      const ocorreuNoModoConversa = modoConversaAtivoRef.current;

      if (ocorreuNoModoConversa) {
        silenciosConsecutivosRef.current += 1;

        if (
          silenciosConsecutivosRef.current <
          MAXIMO_SILENCIOS_CONSECUTIVOS
        ) {
          agendarReinicio('silencio');
          return;
        }

        desativarModoConversa();
      }

      callbacksRef.current.aoRespostaDoSistema(
        respostaDeAusenciaDeFala(ocorreuNoModoConversa)
      );
      atualizarEstado('ocioso');
    },
    [
      agendarReinicio,
      atualizarEstado,
      desativarModoConversa,
      invalidarSessao,
    ]
  );

  const tratarResultado = useCallback(
    (sessao: number, evento: ExpoSpeechRecognitionResultEvent) => {
      if (
        sessaoAtivaRef.current !== sessao ||
        sessaoIniciadaRef.current !== sessao ||
        resultadoEnviadoRef.current
      ) {
        return;
      }

      const transcricao = evento.results[0]?.transcript?.trim() ?? '';

      if (!evento.isFinal) {
        if (montadoRef.current) {
          setTranscricaoParcial(transcricao);
        }
        return;
      }

      const transcricaoFinal = obterTranscricaoFinalAceita({
        sessaoDoEvento: sessao,
        sessaoAtiva: sessaoAtivaRef.current,
        sessaoIniciada: sessaoIniciadaRef.current,
        resultadoEnviado: resultadoEnviadoRef.current,
        evento,
      });

      if (!transcricaoFinal) {
        return;
      }

      resultadoEnviadoRef.current = true;
      silenciosConsecutivosRef.current = 0;

      if (montadoRef.current) {
        setTranscricaoParcial(transcricaoFinal);
      }
      atualizarEstado('processando');

      pararReconhecimentoDeVoz();
      invalidarSessao(sessao);

      void callbacksRef.current
        .aoComandoReconhecido(transcricaoFinal)
        .catch(() => {
          desativarModoConversa();
          callbacksRef.current.aoRespostaDoSistema(
            respostaDeFalhaNoReconhecimento()
          );
          atualizarEstado('erro');
        });
    },
    [atualizarEstado, desativarModoConversa, invalidarSessao]
  );

  const tratarErro = useCallback(
    (sessao: number, evento: ExpoSpeechRecognitionErrorEvent) => {
      if (sessaoAtivaRef.current !== sessao) {
        return;
      }

      if (erroEhCancelamentoVoluntario(evento)) {
        invalidarSessao(sessao);
        atualizarEstado('ocioso');
        return;
      }

      if (erroEhAusenciaDeFala(evento)) {
        apresentarAusenciaDeFala(sessao);
        return;
      }

      if (!invalidarSessao(sessao)) {
        return;
      }

      desativarModoConversa();
      callbacksRef.current.aoRespostaDoSistema(
        respostaDeFalhaNoReconhecimento()
      );
      atualizarEstado('erro');
    },
    [
      apresentarAusenciaDeFala,
      atualizarEstado,
      desativarModoConversa,
      invalidarSessao,
    ]
  );

  const assinarSessao = useCallback(
    (sessao: number) => {
      removerListeners();
      cancelarInscricoesRef.current =
        assinarEventosDeReconhecimento({
          aoIniciar: () => {
            if (sessaoAtivaRef.current === sessao) {
              sessaoIniciadaRef.current = sessao;
              atualizarEstado('escutando');
            }
          },
          aoResultado: (evento) => tratarResultado(sessao, evento),
          aoAusenciaDeFala: () =>
            apresentarAusenciaDeFala(sessao),
          aoErro: (evento) => tratarErro(sessao, evento),
          aoEncerrar: () => {
            if (
              sessaoAtivaRef.current === sessao &&
              !resultadoEnviadoRef.current
            ) {
              apresentarAusenciaDeFala(sessao);
            }
          },
        });
    },
    [
      apresentarAusenciaDeFala,
      atualizarEstado,
      removerListeners,
      tratarErro,
      tratarResultado,
    ]
  );

  const cancelarEscuta = useCallback(() => {
    const sessao = sessaoAtivaRef.current;

    if (sessao === null) {
      return;
    }

    invalidarSessao(sessao);

    try {
      cancelarReconhecimentoDeVoz();
    } catch (error) {
      console.log('Erro ao cancelar reconhecimento:', error);
    }

    atualizarEstado('ocioso');
  }, [atualizarEstado, invalidarSessao]);

  const iniciarEscutaInterna = useCallback(
    async (interromperTts: boolean) => {
      if (
        estadoRef.current === 'escutando' ||
        estadoRef.current === 'processando' ||
        sessaoAtivaRef.current !== null
      ) {
        return;
      }

      cancelarTimerReabertura();

      const sessao = proximaSessaoRef.current + 1;
      proximaSessaoRef.current = sessao;
      sessaoAtivaRef.current = sessao;
      sessaoIniciadaRef.current = null;
      resultadoEnviadoRef.current = false;

      removerListeners();
      if (montadoRef.current) {
        setTranscricaoParcial('');
      }
      atualizarEstado('escutando');

      try {
        if (interromperTts) {
          await callbacksRef.current.sintetizadorDeVoz.parar();
        }

        if (sessaoAtivaRef.current !== sessao) {
          return;
        }

        const estadoPermissao = await resolverPermissaoDeVoz();

        if (sessaoAtivaRef.current !== sessao) {
          return;
        }

        if (estadoPermissao !== 'autorizada') {
          invalidarSessao(sessao);
          desativarModoConversa();
          callbacksRef.current.aoRespostaDoSistema(
            respostaDePermissao(estadoPermissao)
          );
          atualizarEstado('erro');
          return;
        }

        if (!reconhecimentoDeVozDisponivel()) {
          invalidarSessao(sessao);
          desativarModoConversa();
          callbacksRef.current.aoRespostaDoSistema(
            respostaDeServicoIndisponivel()
          );
          atualizarEstado('erro');
          return;
        }

        assinarSessao(sessao);
        iniciarReconhecimentoDeVoz();
      } catch (error) {
        console.log('Erro ao iniciar reconhecimento:', error);

        if (invalidarSessao(sessao)) {
          desativarModoConversa();
          callbacksRef.current.aoRespostaDoSistema(
            respostaDeFalhaNoReconhecimento()
          );
          atualizarEstado('erro');
        }
      }
    },
    [
      assinarSessao,
      atualizarEstado,
      cancelarTimerReabertura,
      desativarModoConversa,
      invalidarSessao,
      removerListeners,
    ]
  );

  iniciarEscutaInternaRef.current = iniciarEscutaInterna;

  const iniciarEscuta = useCallback(async () => {
    if (modoConversaAtivoRef.current) {
      return;
    }

    if (estadoRef.current === 'escutando') {
      cancelarEscuta();
      return;
    }

    await iniciarEscutaInterna(true);
  }, [cancelarEscuta, iniciarEscutaInterna]);

  const iniciarModoConversa = useCallback(async () => {
    if (modoConversaAtivoRef.current) {
      return;
    }

    cancelarEscuta();
    geracaoConversaRef.current += 1;
    silenciosConsecutivosRef.current = 0;
    atualizarModoConversa(true);
    await iniciarEscutaInterna(true);
  }, [
    atualizarModoConversa,
    cancelarEscuta,
    iniciarEscutaInterna,
  ]);

  const encerrarModoConversa = useCallback(
    async (interromperTts = false) => {
      const estavaFalando = estadoRef.current === 'falando';

      desativarModoConversa();
      cancelarEscuta();

      if (interromperTts && estavaFalando) {
        await callbacksRef.current.sintetizadorDeVoz.parar();
      }

      atualizarEstado('ocioso');
    },
    [atualizarEstado, cancelarEscuta, desativarModoConversa]
  );

  const marcarProcessando = useCallback(() => {
    atualizarEstado('processando');
  }, [atualizarEstado]);

  const marcarFalando = useCallback(() => {
    cancelarTimerReabertura();
    atualizarEstado('falando');
  }, [atualizarEstado, cancelarTimerReabertura]);

  const notificarTtsConcluido = useCallback(() => {
    if (modoConversaAtivoRef.current) {
      agendarReinicio('tts-concluido');
      return;
    }

    atualizarEstado('ocioso');
  }, [agendarReinicio, atualizarEstado]);

  const notificarTtsInterrompido = useCallback(() => {
    cancelarTimerReabertura();
    atualizarEstado('ocioso');
  }, [atualizarEstado, cancelarTimerReabertura]);

  const marcarOcioso = useCallback(() => {
    atualizarEstado('ocioso');
  }, [atualizarEstado]);

  const marcarErro = useCallback(() => {
    desativarModoConversa();
    atualizarEstado('erro');
  }, [atualizarEstado, desativarModoConversa]);

  useEffect(() => {
    const tratarMudancaAppState = (proximoEstado: AppStateStatus) => {
      aplicativoAtivoRef.current = proximoEstado === 'active';

      if (proximoEstado !== 'active') {
        desativarModoConversa();
        cancelarEscuta();
        atualizarEstado('ocioso');
      }
    };

    const inscricao = AppState.addEventListener(
      'change',
      tratarMudancaAppState
    );

    return () => inscricao.remove();
  }, [atualizarEstado, cancelarEscuta, desativarModoConversa]);

  useEffect(() => {
    return () => {
      montadoRef.current = false;
      aplicativoAtivoRef.current = false;
      geracaoConversaRef.current += 1;
      cancelarTimerReabertura();

      const sessao = sessaoAtivaRef.current;

      if (sessao !== null) {
        invalidarSessao(sessao, false);
        try {
          cancelarReconhecimentoDeVoz();
        } catch {
          // O módulo nativo pode já ter sido descarregado.
        }
      } else {
        removerListeners();
      }
    };
  }, [
    cancelarTimerReabertura,
    invalidarSessao,
    removerListeners,
  ]);

  return {
    estado,
    modoConversaAtivo,
    transcricaoParcial,
    iniciarEscuta,
    cancelarEscuta,
    iniciarModoConversa,
    encerrarModoConversa,
    marcarProcessando,
    marcarFalando,
    notificarTtsConcluido,
    notificarTtsInterrompido,
    marcarOcioso,
    marcarErro,
  };
}
