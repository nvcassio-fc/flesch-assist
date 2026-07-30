import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

import {
  assinarEventosDeReconhecimento,
  cancelarReconhecimentoDeVoz,
  iniciarReconhecimentoDeVoz,
  pararReconhecimentoDeVoz,
  reconhecimentoDeVozDisponivel,
  solicitarPermissaoDeVoz,
} from '../services/reconhecimento-voz';
import {
  criarRespostaConversa,
  RespostaAssistente,
} from '../types/resposta-assistente';
import { EstadoVoz } from '../types/estado-voz';

type OpcoesEntradaVoz = {
  aoComandoReconhecido: (comando: string) => Promise<void>;
  aoRespostaDoSistema: (resposta: RespostaAssistente) => void;
  interromperFala: () => Promise<void>;
};

type ContextoResultadoFinal = {
  sessaoDoEvento: number;
  sessaoAtiva: number | null;
  sessaoIniciada: number | null;
  resultadoEnviado: boolean;
  evento: ExpoSpeechRecognitionResultEvent;
};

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

function respostaDePermissao(canAskAgain: boolean) {
  return criarRespostaConversa(
    canAskAgain
      ? 'Não consegui acessar o microfone. Autorize a permissão para usar comandos de voz.'
      : 'Não consegui acessar o microfone. Ative a permissão manualmente nas configurações do Android.'
  );
}

function respostaDeAusenciaDeFala() {
  return criarRespostaConversa(
    'Não consegui ouvir um comando. Toque no microfone para tentar novamente.'
  );
}

function respostaDeFalhaNoReconhecimento() {
  return criarRespostaConversa(
    'Não consegui reconhecer sua fala. Tente novamente.'
  );
}

export function useEntradaVoz({
  aoComandoReconhecido,
  aoRespostaDoSistema,
  interromperFala,
}: OpcoesEntradaVoz) {
  const [estado, setEstado] = useState<EstadoVoz>('ocioso');
  const [transcricaoParcial, setTranscricaoParcial] = useState('');

  const montadoRef = useRef(true);
  const proximaSessaoRef = useRef(0);
  const sessaoAtivaRef = useRef<number | null>(null);
  const sessaoIniciadaRef = useRef<number | null>(null);
  const resultadoEnviadoRef = useRef(false);
  const cancelarInscricoesRef = useRef<(() => void) | null>(null);
  const callbacksRef = useRef({
    aoComandoReconhecido,
    aoRespostaDoSistema,
    interromperFala,
  });

  callbacksRef.current = {
    aoComandoReconhecido,
    aoRespostaDoSistema,
    interromperFala,
  };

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

  const apresentarAusenciaDeFala = useCallback(
    (sessao: number) => {
      if (!invalidarSessao(sessao)) {
        return;
      }

      callbacksRef.current.aoRespostaDoSistema(
        respostaDeAusenciaDeFala()
      );

      if (montadoRef.current) {
        setEstado('ocioso');
      }
    },
    [invalidarSessao]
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

      if (montadoRef.current) {
        setTranscricaoParcial(transcricaoFinal);
        setEstado('processando');
      }

      pararReconhecimentoDeVoz();
      invalidarSessao(sessao);

      void callbacksRef.current
        .aoComandoReconhecido(transcricaoFinal)
        .catch(() => {
          callbacksRef.current.aoRespostaDoSistema(
            respostaDeFalhaNoReconhecimento()
          );
          if (montadoRef.current) {
            setEstado('erro');
          }
        });
    },
    [invalidarSessao]
  );

  const tratarErro = useCallback(
    (sessao: number, evento: ExpoSpeechRecognitionErrorEvent) => {
      if (sessaoAtivaRef.current !== sessao) {
        return;
      }

      if (erroEhCancelamentoVoluntario(evento)) {
        invalidarSessao(sessao);
        if (montadoRef.current) {
          setEstado('ocioso');
        }
        return;
      }

      if (erroEhAusenciaDeFala(evento)) {
        apresentarAusenciaDeFala(sessao);
        return;
      }

      if (!invalidarSessao(sessao)) {
        return;
      }

      callbacksRef.current.aoRespostaDoSistema(
        respostaDeFalhaNoReconhecimento()
      );
      if (montadoRef.current) {
        setEstado('erro');
      }
    },
    [apresentarAusenciaDeFala, invalidarSessao]
  );

  const assinarSessao = useCallback(
    (sessao: number) => {
      removerListeners();
      cancelarInscricoesRef.current =
        assinarEventosDeReconhecimento({
          aoIniciar: () => {
            if (sessaoAtivaRef.current === sessao) {
              sessaoIniciadaRef.current = sessao;
              if (montadoRef.current) {
                setEstado('escutando');
              }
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

    if (montadoRef.current) {
      setEstado('ocioso');
    }
  }, [invalidarSessao]);

  const iniciarEscuta = useCallback(async () => {
    if (estado === 'escutando') {
      cancelarEscuta();
      return;
    }

    if (estado === 'processando') {
      return;
    }

    const sessao = proximaSessaoRef.current + 1;
    proximaSessaoRef.current = sessao;
    sessaoAtivaRef.current = sessao;
    sessaoIniciadaRef.current = null;
    resultadoEnviadoRef.current = false;

    removerListeners();
    setTranscricaoParcial('');
    setEstado('escutando');

    try {
      await callbacksRef.current.interromperFala();

      if (sessaoAtivaRef.current !== sessao) {
        return;
      }

      const permissao = await solicitarPermissaoDeVoz();

      if (sessaoAtivaRef.current !== sessao) {
        return;
      }

      if (!permissao.granted) {
        invalidarSessao(sessao);
        callbacksRef.current.aoRespostaDoSistema(
          respostaDePermissao(permissao.canAskAgain)
        );
        setEstado('erro');
        return;
      }

      if (!reconhecimentoDeVozDisponivel()) {
        invalidarSessao(sessao);
        callbacksRef.current.aoRespostaDoSistema(
          criarRespostaConversa(
            'Não consegui iniciar o reconhecimento de voz neste aparelho.'
          )
        );
        setEstado('erro');
        return;
      }

      assinarSessao(sessao);
      iniciarReconhecimentoDeVoz();
    } catch (error) {
      console.log('Erro ao iniciar reconhecimento:', error);

      if (invalidarSessao(sessao)) {
        callbacksRef.current.aoRespostaDoSistema(
          respostaDeFalhaNoReconhecimento()
        );
        setEstado('erro');
      }
    }
  }, [
    assinarSessao,
    cancelarEscuta,
    estado,
    invalidarSessao,
    removerListeners,
  ]);

  const marcarProcessando = useCallback(() => {
    if (montadoRef.current) {
      setEstado('processando');
    }
  }, []);

  const marcarFalando = useCallback(() => {
    if (montadoRef.current) {
      setEstado('falando');
    }
  }, []);

  const marcarOcioso = useCallback(() => {
    if (montadoRef.current) {
      setEstado('ocioso');
    }
  }, []);

  const marcarErro = useCallback(() => {
    if (montadoRef.current) {
      setEstado('erro');
    }
  }, []);

  useEffect(() => {
    return () => {
      montadoRef.current = false;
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
  }, [invalidarSessao, removerListeners]);

  return {
    estado,
    transcricaoParcial,
    iniciarEscuta,
    cancelarEscuta,
    marcarProcessando,
    marcarFalando,
    marcarOcioso,
    marcarErro,
  };
}
